/* eslint-disable @typescript-eslint/no-explicit-any */
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { mergeRows, readImport } from "../lib/csv";
import { startApp } from "./app";

let app: Awaited<ReturnType<typeof startApp>>;
let call: typeof app.call;

before(async () => {
  app = await startApp(3112, 3196);
  call = app.call;
});
beforeEach(() => app.db.collection("libraryentries").deleteMany({}));
after(() => app?.stop());

const show = { type: "series", tmdbId: 1396 };
const page = async (path: string) => (await fetch(app.base + path)).text();

test("ticking episodes moves a series along to finished", async () => {
  const { id } = (await call("/library", "POST", show)).json.item;
  const put = (data: object) => call(`/library/${id}/episodes`, "PUT", data);

  const first = (await put({ season: 1, episodes: [1], watched: true })).json;
  assert.deepEqual([first.item.status, first.item.episodes, first.finished], ["watching", ["1x1"], false]);
  assert.match(await page("/"), /Mark season 1, episode 2 of Breaking Bad as watched/);

  await put({ season: 1, watched: true });
  assert.match(await page("/"), /Mark season 2, episode 1 of/);
  const whole = (await put({ season: 2, watched: true })).json;
  assert.deepEqual(whole.item.episodes.toSorted(), ["1x1", "1x2", "1x3", "2x1"], "unaired episodes are left out");
  assert.doesNotMatch(await page("/"), /Continue watching/, "nothing to continue until the next one airs");
  assert.equal((await put({ season: 2, episodes: [2], watched: true })).json.finished, true);

  assert.deepEqual((await put({ season: 1, watched: false })).json.item.episodes.toSorted(), ["2x1", "2x2"]);
  const { removed } = (await call(`/library/${id}`, "DELETE")).json;
  assert.equal((await call("/library/restore", "POST", removed)).json.item.episodes.length, 2);
});

test("ticking does not disturb a chosen status, and nonsense is refused", async () => {
  const { id } = (await call("/library", "POST", { ...show, status: "watched" })).json.item;
  const put = (data: object) => call(`/library/${id}/episodes`, "PUT", data);
  assert.equal((await put({ season: 1, episodes: [1], watched: true })).json.item.status, "watched");
  assert.equal((await put({ season: 1, episodes: [9], watched: true })).status, 404);
  assert.equal((await put({ season: 9, watched: true })).status, 404);
  const film = (await call("/library", "POST", { type: "movie", tmdbId: 603 })).json.item;
  assert.equal((await call(`/library/${film.id}/episodes`, "PUT", { season: 1, watched: true })).status, 400);
});

test("where to watch shows the chosen country, and the page survives TMDB being down", async () => {
  const html = await page("/title/movie/550");
  assert.match(html, /India/);
  assert.match(html, /alt="Netflix"/);
  await call("/library", "POST", { type: "movie", tmdbId: 27205 });
  await app.withoutTmdb(async () => assert.match(await page("/title/movie/27205"), /Could not check right now/));
});

async function importFile(name: string, text: string) {
  const rows = mergeRows(readImport(name, text)!);
  const { matches } = (await call("/import/match", "POST", { rows: rows.map(({ name, year, imdbId, type, tmdbId }) => ({ name, year, imdbId, type, tmdbId })) })).json;
  const found = rows.flatMap(({ status, rating, notes, watchedDates }, i) =>
    matches[i] ? [{ type: matches[i].type, tmdbId: matches[i].tmdbId, status, rating, notes, watchedDates }] : [],
  );
  return { matches, result: (await call("/import", "POST", { rows: found })).json };
}

test("a Letterboxd import fills gaps, keeps what is there, and can be repeated", async () => {
  await call("/library", "POST", { type: "movie", tmdbId: 603, rating: 2, notes: "mine" });
  const csv = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date,Review
2024-01-02,The Matrix,1999,https://boxd.it/a,5,,,2024-01-01,"theirs"
2024-02-02,Fight Club,1998,https://boxd.it/b,4.5,,,2024-02-01,"Good, ""really"""
2024-02-03,Fight Club,1998,https://boxd.it/b,,Yes,,2024-02-03,
2024-03-03,The Matrix Reloaded Again,2003,https://boxd.it/c,3,,,2024-03-01,`;
  const first = await importFile("diary.csv", csv);
  assert.deepEqual(first.matches.map((m: any) => m && [m.tmdbId, m.status]), [[603, "watchlist"], [550, null], null]);
  assert.deepEqual(first.result, { added: 1, updated: 1, unchanged: 0 });
  const get = async (q: string) => (await call(`/library?q=${q}`)).json.items[0];
  const matrix = await get("matrix");
  assert.deepEqual([matrix.rating, matrix.notes, matrix.status, matrix.watchedDates], [2, "mine", "watched", ["2024-01-01"]]);
  const club = await get("fight");
  assert.deepEqual([club.rating, club.notes, club.watchedDates], [4.5, 'Good, "really"', ["2024-02-01", "2024-02-03"]]);
  assert.deepEqual((await importFile("diary.csv", csv)).result, { added: 0, updated: 0, unchanged: 2 });
});

test("an export can be imported into an empty library", async () => {
  await call("/library", "POST", { type: "movie", tmdbId: 38, status: "dropped", rating: 1.5, notes: 'Line one,\n"two"', watchedDates: ["2020-01-01", "2021-01-01"] });
  await call("/library", "POST", show);
  const res = await fetch(`${app.base}/api/export`);
  assert.match(res.headers.get("content-disposition")!, /attachment; filename="matinee-.*\.csv"/);
  const csv = await res.text();
  await app.db.collection("libraryentries").deleteMany({});
  assert.equal((await importFile("matinee.csv", csv)).result.added, 2);
  const { items } = (await call("/library?sort=title")).json;
  assert.deepEqual([items[0].title.title, items[0].status], ["Breaking Bad", "watchlist"]);
  const { status, rating, notes, watchedDates } = items[1];
  assert.deepEqual([status, rating, notes, watchedDates], ["dropped", 1.5, 'Line one,\n"two"', ["2020-01-01", "2021-01-01"]]);
});
