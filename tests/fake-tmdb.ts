/** A stand-in for TMDB with a few titles, for tests and for running the app without a key: npx tsx tests/fake-tmdb.ts */
import { createServer } from "node:http";

const BACKDROPS: Record<number, string> = {
  603: "/fNG7i7RqMErkcqhohV2a6cV1Ehy.jpg",
  27205: "/s3TBrRGB1iav7gFOCNx3H31MoES.jpg",
  157336: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
  238: "/tmU7GeKVybMWFButWEGl2M4GeiP.jpg",
  550: "/hZkgoQYus5vegHoetLkCJzb17zJ.jpg",
};

/** Season 2 has one episode that has aired and one that has not. */
const SEASONS: Record<string, { episode_number: number; name: string; air_date: string }[]> = {
  0: [{ episode_number: 1, name: "Behind the scenes", air_date: "2008-01-01" }],
  1: [1, 2, 3].map((n) => ({ episode_number: n, name: `First season, part ${n}`, air_date: `2008-01-0${n}` })),
  2: [
    { episode_number: 1, name: "The return", air_date: "2009-01-01" },
    { episode_number: 2, name: "Not out yet", air_date: "2999-01-01" },
  ],
};

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

/** What each title recommends. Anything else recommends nothing. */
const RECOMMENDED: Record<number, number[]> = { 603: [550, 27205, 157336], 27205: [157336, 603] };

const movie = (id: number, imdb: string, title: string, date: string, poster: string | null, genres: string[]) => ({
  id,
  imdb,
  media_type: "movie",
  title,
  release_date: date,
  poster_path: poster,
  genres: genres.map((name) => ({ name })),
  runtime: 128,
  backdrop_path: BACKDROPS[id] ?? null,
});

export const TITLES = [
  movie(603, "tt0133093", "The Matrix", "1999-03-31", "/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg", ["Action", "Science Fiction"]),
  movie(27205, "tt1375666", "Inception", "2010-07-15", "/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg", ["Action", "Science Fiction"]),
  movie(157336, "tt0816692", "Interstellar", "2014-11-05", "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg", ["Drama", "Science Fiction"]),
  movie(238, "tt0068646", "The Godfather", "1972-03-14", "/3bhkrj58Vtu7enYsRolD1fZdja1.jpg", ["Drama", "Crime"]),
  movie(550, "tt0137523", "Fight Club", "1999-10-15", "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg", ["Drama"]),
  movie(38, "tt0338013", "What If? (A Test Title)", "2004-03-19", null, ["Romance"]),
  {
    id: 1396,
    imdb: "tt0903747",
    media_type: "tv",
    name: "Breaking Bad",
    first_air_date: "2008-01-20",
    poster_path: "/ggFHVNu6YYI5L9pCfOacjizRGt.jpg",
    genres: [{ name: "Drama" }, { name: "Crime" }],
    episode_run_time: [47],
    backdrop_path: "/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
    last_episode_to_air: { season_number: 2, episode_number: 1, air_date: day(-2) },
    next_episode_to_air: { season_number: 2, episode_number: 2, air_date: day(5) },
    seasons: Object.entries(SEASONS).map(([n, e]) => ({
      season_number: Number(n),
      name: n === "0" ? "Specials" : `Season ${n}`,
      episode_count: e.length,
    })),
  },
  // Enough extra titles to test paging.
  ...Array.from({ length: 30 }, (_, i) =>
    movie(9000 + i, `tt90000${String(i).padStart(2, "0")}`, `Filler ${String(i).padStart(2, "0")}`, "2001-01-01", null, ["Filler"]),
  ),
];

export function startFakeTmdb(port: number) {
  const server = createServer((req, res) => {
    const url = new URL(req.url!, "http://localhost");
    const send = (status: number, data: unknown) =>
      res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
    const [, kind, id, part, number] = url.pathname.split("/");
    if (kind === "search") {
      const q = url.searchParams.get("query")!.toLowerCase();
      return send(200, { results: TITLES.filter(
          (t) => (id === "multi" || t.media_type === id) && ("title" in t ? t.title : t.name).toLowerCase().includes(q),
        ),
      });
    }
    if (kind === "trending") return send(200, { results: [{ id: 1, media_type: "person", name: "Somebody Famous" }, ...TITLES.slice(0, 12)] });
    if (kind === "find") {
      const hits = TITLES.filter((t) => t.imdb === id);
      return send(200, {
        movie_results: hits.filter((t) => t.media_type === "movie"),
        tv_results: hits.filter((t) => t.media_type === "tv"),
      });
    }
    const hit = TITLES.find((t) => t.media_type === kind && t.id === Number(id));
    if (!hit) return send(404, {});
    if (part === "recommendations")
      return send(200, { results: (RECOMMENDED[hit.id] ?? []).map((n) => TITLES.find((t) => t.id === n)) });
    if (part === "season") return SEASONS[number] ? send(200, { episodes: SEASONS[number] }) : send(404, {});
    if (part === "watch") {
      const netflix = { provider_name: "Netflix", logo_path: "/pbpMk2JmcoNnQwx5JGpXngfoWtp.jpg" };
      return send(200, { results: { IN: { link: "https://www.themoviedb.org/", flatrate: [netflix] } } });
    }
    send(200, {
      ...hit,
      overview: "A stand-in plot summary, long enough to show how a real one wraps over several lines on the title page.",
      vote_average: 8.24,
      vote_count: 1000,
      external_ids: { imdb_id: hit.imdb },
      credits: {
        cast: ["Ada Example", "Bo Sample", "Cy Placeholder", "Di Standin", "Ed Mockup"].map((name, i) => ({
          name,
          character: `Role ${i + 1}`,
        })),
      },
      videos: { results: [{ site: "YouTube", type: "Trailer", key: "vKQi3bBA1y8" }] },
    });
  });
  return new Promise<typeof server>((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (process.argv[1]?.endsWith("fake-tmdb.ts")) startFakeTmdb(3199).then(() => console.log("Fake TMDB on port 3199"));
