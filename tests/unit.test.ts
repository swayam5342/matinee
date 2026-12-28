import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { readImport } from "../lib/csv";
import { rank } from "../lib/discover";
import { airDay, airedThisWeek, nextEpisode } from "../lib/episodes";
import { entryPatch, listQuery } from "../lib/library";
import { computeStats } from "../lib/stats";
import { fetchTrending } from "../lib/tmdb";
import { localToday, statusChange } from "../lib/types";

test("marking as watched records today once, in order", () => {
  assert.deepEqual(statusChange("watched", ["2026-05-01"], "2026-01-02"), {
    status: "watched",
    watchedDates: ["2026-01-02", "2026-05-01"],
  });
  assert.deepEqual(statusChange("watched", ["2026-01-02"], "2026-01-02"), { status: "watched" });
  assert.deepEqual(statusChange("dropped", [], "2026-01-02"), { status: "dropped" });
});

test("today is the local date", () => {
  assert.equal(localToday(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("bad entry values are refused", () => {
  for (const bad of [{ rating: 5.5 }, { rating: 0.7 }, { rating: 0 }, { status: "seen" }, { watchedDates: ["2026-02-30"] }, { userId: "x" }])
    assert.equal(entryPatch.safeParse(bad).success, false, JSON.stringify(bad));
  assert.deepEqual(entryPatch.parse({ watchedDates: ["2026-02-02", "2026-01-01", "2026-02-02"] }).watchedDates, ["2026-01-01", "2026-02-02"]);
});

test("a hand-edited library address falls back to defaults", () => {
  assert.deepEqual(listQuery.parse({ status: "nope", sort: "x", offset: "-4", genre: ["a", "b"] }), {
    status: undefined, genre: undefined, sort: "added", offset: 0,
  });
});

test("the next episode follows the furthest one watched, once it has aired", () => {
  const show = {
    seasons: [
      { number: 0, name: "", episodes: 5 },
      { number: 1, name: "", episodes: 2 },
      { number: 3, name: "", episodes: 4 },
    ],
    lastAired: { season: 3, episode: 2 },
  };
  assert.deepEqual(nextEpisode(show, []), { season: 1, episode: 1 });
  assert.deepEqual(nextEpisode(show, ["0x4"]), { season: 1, episode: 1 });
  assert.deepEqual(nextEpisode(show, ["1x2"]), { season: 3, episode: 1 });
  assert.equal(nextEpisode(show, ["3x2"]), null);
  assert.equal(nextEpisode(show, ["3x4"]), null);
  assert.equal(nextEpisode({ ...show, lastAired: null }, []), null);
});

test("IMDb and Letterboxd files are told apart", () => {
  const imdb = readImport("ratings.csv", "Const,Your Rating,Date Rated,Title,URL,Title Type,Year\ntt0133093,9,2024-01-01,The Matrix,x,Movie,1999\n")![0];
  assert.deepEqual([imdb.imdbId, imdb.rating, imdb.status, imdb.watchedDates], ["tt0133093", 4.5, "watched", []]);
  const list = readImport("export.csv", "Position,Const,Title,Year,Your Rating\n1,tt0133093,The Matrix,1999,\n2,tt0137523,Fight Club,1999,7")!;
  assert.deepEqual(list.map((r) => r.status), ["watchlist", "watched"]);
  const plain = "\uFEFFDate,Name,Year,Letterboxd URI\r\n2024-01-01,Up,2009,x\r\n";
  assert.equal(readImport("watchlist.csv", plain)![0].status, "watchlist");
  assert.equal(readImport("watched.csv", plain)![0].status, "watched");
  assert.equal(readImport("profile.csv", "Username,Email\na,b"), null);
});

test("stats add up", () => {
  const film = { type: "movie", year: "1999", genres: ["Action"], runtime: 120, seasons: [], cast: [{ name: "Ann", photo: null }, { name: "Ann", photo: null }] };
  const show = { type: "series", year: "2008", genres: ["Drama", "Action"], runtime: 60, seasons: [{ number: 0, episodes: 9 }, { number: 1, episodes: 3 }], cast: [{ name: "Bea", photo: null }, { name: "Ann", photo: "/ann.jpg" }] };
  const row = { rating: null, watchedDates: [], episodes: [] };
  const s = computeStats(
    [
      { ...row, status: "watched", rating: 4, watchedDates: ["2025-01-31", "2025-12-01"], title: film },
      { ...row, status: "watched", rating: 3.5, title: film },
      { ...row, status: "watchlist", title: film },
      { ...row, status: "watching", episodes: ["1x1"], title: show },
      { ...row, status: "watched", title: show },
    ],
    "2025-12-29",
  );
  assert.equal(s.hours, 4 + 2 + 0 + 1 + 3);
  assert.deepEqual([s.averageRating, s.rated, s.byStatus.watched], [3.8, 2, 3]);
  assert.deepEqual([s.months.length, s.months[0], s.months[11]], [12, { label: "2025-01", value: 1 }, { label: "2025-12", value: 1 }]);
  assert.deepEqual(s.genres[0], { label: "Action", value: 5 });
  assert.deepEqual(s.actors, [{ name: "Ann", photo: "/ann.jpg", titles: 4 }, { name: "Bea", photo: null, titles: 2 }], "the watchlist does not count");
  assert.deepEqual(s.decades, [{ label: "2000s", value: 2 }, { label: "1990s", value: 3 }]);
});

test("air dates read naturally, across a new year too", () => {
  const today = "2026-12-29";
  assert.deepEqual(
    ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"].map((d) => airDay(d, today)),
    ["Today", "Tomorrow", "Thursday 31 December", "1 January 2027"],
  );
  assert.deepEqual(
    ["2026-12-30", "2026-12-29", "2026-12-23", "2026-12-22", null].map((d) => airedThisWeek(d, today)),
    [false, true, true, false, false],
  );
});

test("suggestions made by several liked titles come first, once each", () => {
  const t = (tmdbId: number, type: "movie" | "series" = "movie") => ({ type, tmdbId, title: `T${tmdbId}`, year: "", poster: null });
  const ranked = rank([
    { because: "A", found: [t(1), t(2), t(3)] },
    { because: "B", found: [t(3), t(1, "series")] },
  ]);
  assert.deepEqual(ranked.map((r) => [r.type, r.tmdbId, r.because]), [
    ["movie", 3, "A"], ["movie", 1, "A"], ["movie", 2, "A"], ["series", 1, "B"],
  ]);
});

test("a request to TMDB is repeated when the connection is cut", async () => {
  let asked = 0;
  const server = createServer((req, res) => {
    if (++asked < 4) return req.socket.destroy();
    res.end(JSON.stringify({ results: [{ id: 1, media_type: "movie", title: "Got through", poster_path: null }] }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  process.env.TMDB_API_KEY = "test";
  process.env.TMDB_API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    assert.equal((await fetchTrending())[0].title, "Got through");
    assert.equal(asked, 4);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
