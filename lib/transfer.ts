import { z } from "zod";
import { connect, Collection, LibraryEntry, Title, type CollectionDoc, type EntryDoc, type TitleDoc } from "./db";
import { BATCH, toCsv } from "./csv";
import { entryFields, savedStatuses, titleRef } from "./library";
import { getTitle } from "./titles";
import { findByImdbId, matchTitle } from "./tmdb";
import { TITLE_TYPES, type SearchResult } from "./types";

export const matchBody = z.object({
  rows: z
    .array(
      z.object({
        name: z.string().max(500),
        year: z.string().regex(/^(\d{4})?$/),
        imdbId: z.string().regex(/^tt\d{7,10}$/).nullable(),
        type: z.enum(TITLE_TYPES).nullable(),
        tmdbId: z.number().int().positive().nullable(),
      }),
    )
    .max(BATCH),
});
export const importBody = z.object({ rows: z.array(titleRef.extend(entryFields.shape)).max(BATCH) });

/** One result per row, in order. Null means not found. */
export async function matchRows({ rows }: z.infer<typeof matchBody>): Promise<(SearchResult | null)[]> {
  const found = await Promise.all(
    rows.map(async ({ name, year, imdbId, type, tmdbId }) => {
      if (type && tmdbId) return getTitle({ type, tmdbId });
      if (imdbId) return (await findByImdbId(imdbId))[0] ?? null;
      return matchTitle(name, year);
    }),
  );
  const statuses = await savedStatuses(found.filter((f) => f !== null));
  return found.map(
    (f) =>
      f && {
        type: f.type,
        tmdbId: f.tmdbId,
        title: f.title,
        year: f.year,
        poster: f.poster,
        status: statuses.get(`${f.type}/${f.tmdbId}`) ?? null,
      },
  );
}

/** Adds new titles. For saved ones it only fills in what is missing, so importing twice changes nothing. */
export async function importRows({ rows }: z.infer<typeof importBody>) {
  await connect();
  const titles = await Promise.all(rows.map(({ type, tmdbId }) => getTitle({ type, tmdbId })));
  const result = { added: 0, updated: 0, unchanged: 0 };
  for (const [i, { status, rating, notes, watchedDates }] of rows.entries()) {
    const titleId = titles[i]?.id;
    if (!titleId) continue;
    const saved = await LibraryEntry.findOne({ titleId }).lean<EntryDoc>();
    if (!saved) {
      await LibraryEntry.create({ titleId, status, rating, notes, watchedDates });
      result.added++;
      continue;
    }
    const dates = [...new Set([...saved.watchedDates, ...watchedDates])].sort();
    const patch = {
      ...(saved.rating == null && rating != null && { rating }),
      ...(!saved.notes && notes && { notes }),
      ...(dates.length > saved.watchedDates.length && { watchedDates: dates }),
      ...(saved.status === "watchlist" && status !== "watchlist" && { status }),
    };
    if (Object.keys(patch).length) {
      await LibraryEntry.updateOne({ _id: saved._id }, { $set: patch });
      result.updated++;
    } else result.unchanged++;
  }
  return result;
}

export async function exportCsv() {
  await connect();
  const [entries, collections] = await Promise.all([
    LibraryEntry.find().sort({ createdAt: 1 }).lean<EntryDoc[]>(),
    Collection.find().lean<CollectionDoc[]>(),
  ]);
  const titles = await Title.find({ _id: { $in: entries.map((e) => e.titleId) } }).lean<TitleDoc[]>();
  const byId = new Map(titles.map((t) => [String(t._id), t]));
  const head = ["Title", "Year", "Type", "tmdbID", "imdbID", "Status", "Rating", "WatchedDates", "Notes", "Collections", "Episodes"];
  const rows = entries.flatMap((e) => {
    const t = byId.get(String(e.titleId));
    if (!t) return [];
    const lists = collections.filter((c) => c.titleIds.some((id) => id.equals(e.titleId))).map((c) => c.name);
    return [
      [t.title, t.year, t.type, t.tmdbId, t.imdbId ?? "", e.status, e.rating ?? "", e.watchedDates.join(" "), e.notes, lists.join("; "), (e.episodes ?? []).join(" ")],
    ];
  });
  // The leading mark tells Excel the file is UTF-8.
  return `\uFEFF${toCsv([head, ...rows])}\r\n`;
}
