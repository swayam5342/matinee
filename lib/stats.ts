import { connect, LibraryEntry, Title, type EntryDoc, type TitleDoc } from "./db";
import { STATUSES, type Status } from "./types";

export interface StatRow {
  status: Status;
  rating: number | null;
  watchedDates: string[];
  episodes: string[];
  title: { type: string; year: string; genres: string[]; runtime: number | null; seasons: { number: number; episodes: number }[]; cast: Actor[] };
}

interface Actor {
  name: string;
  photo: string | null;
}

export interface Bar {
  label: string;
  value: number;
}

/** How many times the title, or how many of its episodes, were watched. */
function viewings({ status, watchedDates, episodes, title }: StatRow) {
  if (title.type === "movie") return watchedDates.length || Number(status === "watched");
  if (episodes.length || status !== "watched") return episodes.length;
  return title.seasons.filter((s) => s.number > 0).reduce((sum, s) => sum + s.episodes, 0);
}

function tally(labels: string[]) {
  const counts = new Map<string, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  return [...counts].map(([label, value]): Bar => ({ label, value }));
}

/** The actors in the most titles that were watched, at least in part. */
function topActors(rows: StatRow[]) {
  const all = new Map<string, Actor & { titles: number }>();
  for (const row of rows.filter(viewings)) {
    // One actor can be listed twice in a title, once for each role.
    for (const { name, photo } of new Map(row.title.cast.map((c) => [c.name, c])).values()) {
      const seen = all.get(name);
      all.set(name, { name, photo: seen?.photo ?? photo, titles: (seen?.titles ?? 0) + 1 });
    }
  }
  return [...all.values()].sort((a, b) => b.titles - a.titles || a.name.localeCompare(b.name)).slice(0, 12);
}

/** The 12 months up to and including the given one, as YYYY-MM. */
function lastMonths(today: string) {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(y, m - 12 + i, 1)).toISOString().slice(0, 7));
}

export function computeStats(rows: StatRow[], today: string) {
  const rated = rows.flatMap((r) => r.rating ?? []);
  const perMonth = tally(rows.flatMap((r) => r.watchedDates.map((d) => d.slice(0, 7))));
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, rows.filter((r) => r.status === s).length]));
  return {
    total: rows.length,
    byStatus: byStatus as Record<Status, number>,
    hours: Math.round(rows.reduce((sum, r) => sum + viewings(r) * (r.title.runtime ?? 0), 0) / 60),
    rated: rated.length,
    averageRating: rated.length ? Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10 : null,
    months: lastMonths(today).map((label): Bar => ({ label, value: perMonth.find((m) => m.label === label)?.value ?? 0 })),
    genres: tally(rows.flatMap((r) => r.title.genres))
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label))
      .slice(0, 5),
    actors: topActors(rows),
    decades: tally(rows.flatMap((r) => (r.title.year ? `${r.title.year.slice(0, 3)}0s` : []))).sort((a, b) =>
      b.label.localeCompare(a.label),
    ),
  };
}

export async function loadStats(today: string) {
  await connect();
  const entries = await LibraryEntry.find().lean<EntryDoc[]>();
  const titles = await Title.find({ _id: { $in: entries.map((e) => e.titleId) } }).lean<TitleDoc[]>();
  const byId = new Map(titles.map((t) => [String(t._id), t]));
  const rows = entries.flatMap((e): StatRow[] => {
    const t = byId.get(String(e.titleId));
    if (!t) return [];
    const seasons = (t.seasons ?? []).map((s) => ({ number: s.number ?? 0, episodes: s.episodes ?? 0 }));
    const cast = t.cast.flatMap((c) => (c.name ? [{ name: c.name, photo: c.photo ?? null }] : []));
    return [
      {
        status: e.status as Status,
        rating: e.rating ?? null,
        watchedDates: e.watchedDates,
        episodes: e.episodes ?? [],
        title: { type: t.type, year: t.year, genres: t.genres, runtime: t.runtime ?? null, seasons, cast },
      },
    ];
  });
  return computeStats(rows, today);
}
