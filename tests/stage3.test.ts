import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { startApp } from "./app";

let app: Awaited<ReturnType<typeof startApp>>;
let call: typeof app.call;

before(async () => {
  app = await startApp(3113, 3195);
  call = app.call;
});
beforeEach(async () => {
  await app.db.collection("libraryentries").deleteMany({});
  await app.db.collection("dismisseds").deleteMany({});
});
after(() => app?.stop());

const page = async (path: string) => (await fetch(app.base + path)).text();
const offers = (html: string) => [...html.matchAll(/aria-label="Add ([^"]+) to watchlist"/g)].map((m) => m[1]);
const forYou = async () => offers((await page("/discover")).split('id="trending"')[0]);

test("suggestions follow high ratings and leave out saved and dismissed titles", async () => {
  await call("/library", "POST", { type: "movie", tmdbId: 603, rating: 3.5 });
  assert.match(await page("/discover"), /Rate something 4 stars or higher/);

  await call("/library", "POST", { type: "movie", tmdbId: 603, rating: 4 });
  assert.deepEqual(await forYou(), ["Fight Club", "Inception", "Interstellar"]);
  assert.match(await page("/discover"), /Because you liked (<!-- -->)?The Matrix/);

  await call("/library", "POST", { type: "movie", tmdbId: 550 });
  assert.deepEqual(await forYou(), ["Inception", "Interstellar"]);

  const film = { type: "movie", tmdbId: 27205 };
  assert.equal((await call("/dismissed", "POST", film)).status, 200);
  assert.equal((await call("/dismissed", "POST", film)).status, 200, "twice is fine");
  assert.ok(!offers(await page("/discover")).includes("Inception"), "gone from trending too");
  await call("/dismissed", "DELETE", film);
  assert.deepEqual(await forYou(), ["Inception", "Interstellar"]);
  assert.equal((await call("/dismissed", "POST", { type: "person", tmdbId: 1 })).status, 400);
});

test("trending fills an empty home page, without people", async () => {
  const html = await page("/");
  assert.match(html, /Trending this week/);
  assert.ok(offers(html).includes("Breaking Bad"));
  assert.doesNotMatch(html, /Somebody Famous/);
  await call("/library", "POST", { type: "movie", tmdbId: 603 });
  assert.doesNotMatch(await page("/"), /Trending this week/);
});

test("home announces new and coming episodes of series being watched", async () => {
  const { id } = (await call("/library", "POST", { type: "series", tmdbId: 1396 })).json.item;
  assert.doesNotMatch(await page("/"), /New episode/, "not for the watchlist");
  await call(`/library/${id}`, "PATCH", { status: "watching" });
  const html = await page("/");
  assert.match(html, /New episode this week/);
  assert.match(html, /New episodes coming up/);
  await call(`/library/${id}/episodes`, "PUT", { season: 2, episodes: [1], watched: true });
  const caughtUp = await page("/");
  assert.doesNotMatch(caughtUp, /Continue watching/);
  assert.match(caughtUp, /New episodes coming up/);
});
