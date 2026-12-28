import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import type { Connection } from "mongoose";
import { startApp } from "./app";
import { TITLES } from "./fake-tmdb";

let app: Awaited<ReturnType<typeof startApp>>;
let call: typeof app.call;
let db: Connection;

before(async () => {
  app = await startApp(3111, 3198);
  ({ call, db } = app);
});
after(() => app?.stop());

const matrix = { type: "movie", tmdbId: 603 };

test("other websites cannot change anything", async () => {
  for (const site of ["cross-site", "same-site"])
    assert.equal((await call("/library", "POST", matrix, { "Sec-Fetch-Site": site })).status, 403);
  assert.equal((await call("/library")).json.items.length, 0);
});

test("search accepts IMDb IDs and links", async () => {
  for (const q of ["tt0903747", "https://www.imdb.com/title/tt0903747/?ref_=x"]) {
    const { json } = await call(`/search?q=${encodeURIComponent(q)}`);
    assert.deepEqual([json.results.length, json.results[0].type, json.results[0].title], [1, "series", "Breaking Bad"]);
  }
});

test("saving takes a status and rating, and saving again keeps them", async () => {
  await call("/library", "POST", { ...matrix, status: "watched", rating: 4.5 });
  const { item } = (await call("/library", "POST", matrix)).json;
  assert.deepEqual([item.status, item.rating], ["watched", 4.5]);
  await Promise.all(Array.from({ length: 5 }, () => call("/library", "POST", { type: "movie", tmdbId: 550 })));
  assert.equal((await call("/library?q=fight")).json.items.length, 1);
});

test("bad requests are refused", async () => {
  assert.equal((await call("/library", "POST", { type: "movie", tmdbId: 1 })).status, 404);
  assert.equal((await call("/library", "POST", { ...matrix, rating: 9 })).status, 400);
  assert.equal((await call("/library", "POST", { ...matrix, userId: "someone" })).status, 400);
  assert.equal((await call("/library/not-an-id", "PATCH", { rating: 1 })).status, 400);
  assert.equal((await call("/collections/6b32b055f6ea5d012ba77552", "PATCH", { name: "x" })).status, 404);
});

test("the library filters, sorts and pages", async () => {
  await db.collection("libraryentries").deleteMany({});
  for (const t of TITLES.filter((t) => "title" in t && t.title.startsWith("Filler"))) await call("/library", "POST", { type: "movie", tmdbId: t.id });
  await call("/library", "POST", { type: "series", tmdbId: 1396 });
  await call("/library", "POST", { type: "movie", tmdbId: 38, rating: 3 });
  const names = async (query: string) => (await call(`/library?${query}`)).json.items.map((i: any) => i.title.title); // eslint-disable-line @typescript-eslint/no-explicit-any

  const first = (await call("/library?sort=title")).json;
  const second = (await call("/library?sort=title&offset=24")).json;
  assert.deepEqual([first.items.length, first.hasMore, second.items.length, second.hasMore], [24, true, 8, false]);
  assert.equal(new Set([...first.items, ...second.items].map((i) => i.id)).size, 32);

  assert.deepEqual(await names("type=series"), ["Breaking Bad"]);
  assert.deepEqual(await names("genre=Crime"), ["Breaking Bad"]);
  assert.deepEqual(await names(`q=${encodeURIComponent("IF? (a")}`), ["What If? (A Test Title)"]);
  assert.equal((await names("sort=rating"))[0], "What If? (A Test Title)");
  assert.equal((await names("status=watched")).length, 0);
});

test("removing can be undone, with collections and order", async () => {
  const { collection } = (await call("/collections", "POST", { name: "Order" })).json;
  assert.equal((await call("/collections", "POST", { name: "ORDER" })).status, 409);
  const items = [];
  for (const tmdbId of [603, 550, 27205]) items.push((await call("/library", "POST", { type: "movie", tmdbId })).json.item);
  await call(`/library/${items[0].id}`, "PATCH", { rating: 4.5 });
  for (const i of items) await call(`/collections/${collection.id}/titles`, "POST", { titleId: i.title.id });
  const ids = items.map((i) => i.title.id);
  const order = async () => (await call(`/collections/${collection.id}`)).json.collection.items.map((i: any) => i.title.id); // eslint-disable-line @typescript-eslint/no-explicit-any

  const moved = [ids[1], ids[0], ids[2]];
  assert.equal((await call(`/collections/${collection.id}`, "PATCH", { titleIds: moved })).status, 200);
  assert.equal((await call(`/collections/${collection.id}`, "PATCH", { titleIds: ids.slice(1) })).status, 409);
  assert.deepEqual(await order(), moved);

  await call(`/library/${items[0].id}`, "PATCH", { notes: "keep me", watchedDates: ["2020-02-02"] });
  const { removed } = (await call(`/library/${items[0].id}`, "DELETE")).json;
  assert.deepEqual(await order(), [ids[1], ids[2]]);
  const { item } = (await call("/library/restore", "POST", removed)).json;
  assert.deepEqual([item.rating, item.notes, item.watchedDates], [4.5, "keep me", ["2020-02-02"]]);
  assert.deepEqual(await order(), moved);
  assert.equal((await call("/library/restore", "POST", removed)).status, 409);
});

test("adding to a collection also adds to the library", async () => {
  const { json } = await call("/library", "POST", { type: "movie", tmdbId: 238 });
  await call(`/library/${json.item.id}`, "DELETE");
  const { collection } = (await call("/collections", "POST", { name: "Crime" })).json;
  await call(`/collections/${collection.id}/titles`, "POST", { titleId: json.item.title.id });
  assert.equal((await call("/library?q=godfather")).json.items[0].status, "watchlist");
});

test("a saved title still opens when TMDB is down and the copy is old", async () => {
  await db.collection("titles").updateOne({ tmdbId: 603 }, { $set: { refreshedAt: new Date(0) } });
  await app.withoutTmdb(async () => {
    assert.equal((await fetch(`${app.base}/title/movie/603`)).status, 200);
  });
});

test("pages answer with the right status", async () => {
  const get = (path: string) => fetch(app.base + path);
  for (const p of ["/", "/title/movie/603", "/library", "/collections", "/stats", "/import", "/robots.txt", "/sitemap.xml", "/llms.txt", "/manifest.webmanifest"])
    assert.equal((await get(p)).status, 200, p);
  for (const p of ["/nope", "/title/movie/1", "/title/book/603", "/title/movie/abc", "/collections/nope"]) assert.equal((await get(p)).status, 404, p);
  assert.match(await (await get("/robots.txt")).text(), new RegExp(`Sitemap: ${app.base}/sitemap.xml`));
});

test("the old library moves across, and moving it twice changes nothing", async () => {
  const old = db.useDb(`${app.dbName}_old`);
  const { insertedIds } = await old.collection("movies").insertMany([
    { imdbID: "tt0816692", title: "Interstellar", watched: true, createdAt: new Date("2025-01-01") },
    { imdbID: "tt0903747", title: "Breaking Bad", watched: false, createdAt: new Date("2025-02-01") },
    { imdbID: "tt9999999", title: "Lost Film", watched: false, createdAt: new Date("2025-03-01") },
  ]);
  await old.collection("collections").insertOne({ name: "Space", movies: [insertedIds[1], insertedIds[0], insertedIds[2]], createdAt: new Date() });
  const run = (...args: string[]) =>
    promisify(execFile)(process.execPath, ["--import", "tsx", "scripts/migrate.ts", ...args], {
      env: { ...app.env, OLD_MONGODB_URI: `${app.mongo}/${app.dbName}_old` },
    });
  try {
    await db.collection("libraryentries").deleteMany({});
    await db.collection("collections").deleteMany({});
    const { stdout } = await run();
    assert.match(stdout, /3 titles\. Matched: 2\. Not matched: 1\./);
    assert.match(stdout, /Lost Film \(tt9999999\)/);
    assert.equal((await call("/library")).json.items.length, 0, "a dry run saves nothing");
    await run("--apply");
    await run("--apply");
    const { items } = (await call("/library")).json;
    assert.deepEqual(
      items.map((i: any) => [i.title.title, i.status, i.watchedDates.length]), // eslint-disable-line @typescript-eslint/no-explicit-any
      [["Breaking Bad", "watchlist", 0], ["Interstellar", "watched", 0]],
    );
    const { collections } = (await call("/collections")).json;
    assert.deepEqual([collections.length, collections[0].titleIds.length], [1, 2]);
  } finally {
    await old.dropDatabase();
  }
});
