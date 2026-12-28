import { z } from "zod";
import { Collection, connect, isDuplicate, LibraryEntry, Title, type EntryDoc, type TitleDoc } from "./db";
import { HttpError, notFound, objectId } from "./http";
import { getTitle, toSummary } from "./titles";
import {
  refKey,
  SORTS,
  STATUSES,
  TITLE_TYPES,
  type LibraryItem,
  type RemovedEntry,
  type Status,
  type TitleRef,
  type TitleType,
} from "./types";

export const titleRef = z.object({ type: z.enum(TITLE_TYPES), tmdbId: z.coerce.number().int().positive() });

export const entryFields = z.object({
  status: z.enum(STATUSES),
  rating: z.number().min(0.5).max(5).multipleOf(0.5).nullable(),
  notes: z.string().max(5000),
  watchedDates: z
    .array(z.iso.date())
    .max(500)
    .transform((dates) => [...new Set(dates)].sort()),
});
export const entryPatch = entryFields.partial().strict();
export const saveBody = titleRef.extend(entryFields.partial().shape).strict();
export const restoreBody = titleRef.extend(entryFields.shape).extend({
  createdAt: z.iso.datetime(),
  episodes: z.array(z.string().regex(/^\d{1,4}x\d{1,4}$/)).max(10_000),
  collections: z.array(z.object({ id: objectId, index: z.number().int().min(0) })).max(1000),
});

/** Bad values in a hand-edited URL fall back to the defaults. */
export const listQuery = z.object({
  status: z.enum(STATUSES).optional().catch(undefined),
  type: z.enum(TITLE_TYPES).optional().catch(undefined),
  genre: z.string().max(50).optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  sort: z.enum(SORTS).catch("added"),
  offset: z.coerce.number().int().min(0).catch(0),
});
export type ListQuery = z.infer<typeof listQuery>;

const PAGE = 24;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const toItem = (e: EntryDoc, t: TitleDoc): LibraryItem => ({
  id: String(e._id),
  status: e.status as Status,
  rating: e.rating ?? null,
  notes: e.notes,
  watchedDates: e.watchedDates,
  episodes: e.episodes ?? [],
  title: toSummary(t),
});

const joinTitle = () => [
  { $lookup: { from: Title.collection.name, localField: "titleId", foreignField: "_id", as: "t" } },
  { $unwind: "$t" },
];

export async function listLibrary(query: ListQuery) {
  await connect();
  const { status, type, genre, q, sort, offset } = query;
  const order: Record<ListQuery["sort"], Record<string, 1 | -1>> = {
    added: { createdAt: -1 },
    title: { "t.title": 1 },
    year: { "t.year": -1 },
    rating: { rating: -1 },
  };
  const rows = await LibraryEntry.aggregate<EntryDoc & { t: TitleDoc }>([
    { $match: { ...(status && { status }) } },
    ...joinTitle(),
    {
      $match: {
        ...(type && { "t.type": type }),
        ...(genre && { "t.genres": genre }),
        ...(q && { "t.title": { $regex: escapeRegex(q), $options: "i" } }),
      },
    },
    { $sort: { ...order[sort], _id: -1 } },
    { $skip: offset },
    { $limit: PAGE + 1 },
  ]).collation({ locale: "en", strength: 1 });
  return { items: rows.slice(0, PAGE).map((r) => toItem(r, r.t)), hasMore: rows.length > PAGE };
}

export async function libraryGenres(): Promise<string[]> {
  await connect();
  const rows = await LibraryEntry.aggregate<{ _id: string }>([
    ...joinTitle(),
    { $unwind: "$t.genres" },
    { $group: { _id: "$t.genres" } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((r) => r._id);
}

export async function randomFromWatchlist(): Promise<LibraryItem | null> {
  await connect();
  const [row] = await LibraryEntry.aggregate<EntryDoc & { t: TitleDoc }>([
    { $match: { status: "watchlist" } },
    { $sample: { size: 1 } },
    ...joinTitle(),
  ]);
  return row ? toItem(row, row.t) : null;
}

export async function findEntry(titleId: string): Promise<LibraryItem | null> {
  await connect();
  const entry = await LibraryEntry.findOne({ titleId }).lean<EntryDoc>();
  const title = entry && (await Title.findById(titleId).lean<TitleDoc>());
  return title ? toItem(entry, title) : null;
}

export async function savedStatuses(refs: TitleRef[]): Promise<Map<string, Status>> {
  await connect();
  if (!refs.length) return new Map();
  const titles = await Title.find({ $or: refs.map(({ type, tmdbId }) => ({ type, tmdbId })) }).lean<TitleDoc[]>();
  const entries = await LibraryEntry.find({ titleId: { $in: titles.map((t) => t._id) } }).lean<EntryDoc[]>();
  const byTitle = new Map(entries.map((e) => [String(e.titleId), e.status as Status]));
  return new Map(
    titles.flatMap((t) => {
      const status = byTitle.get(String(t._id));
      return status ? [[refKey({ type: t.type as TitleType, tmdbId: t.tmdbId }), status] as const] : [];
    }),
  );
}

/** Adds the title, or updates only the given fields when it is already saved. */
export async function saveToLibrary({ type, tmdbId, ...patch }: z.infer<typeof saveBody>) {
  const title = await getTitle({ type, tmdbId });
  if (!title) throw notFound("Title");
  await LibraryEntry.findOneAndUpdate(
    { titleId: title.id },
    { $set: patch },
    { upsert: true, setDefaultsOnInsert: true },
  );
  return (await findEntry(title.id))!;
}

export async function updateEntry(entryId: string, patch: z.infer<typeof entryPatch>) {
  await connect();
  const entry = await LibraryEntry.findOneAndUpdate(
    { _id: entryId },
    { $set: patch },
    { returnDocument: "after" },
  ).lean<EntryDoc>();
  if (!entry) throw notFound("Library entry");
  return (await findEntry(String(entry.titleId)))!;
}

export async function removeEntry(entryId: string): Promise<RemovedEntry> {
  await connect();
  const entry = await LibraryEntry.findOneAndDelete({ _id: entryId }).lean<EntryDoc>();
  if (!entry) throw notFound("Library entry");
  const holding = await Collection.find({ titleIds: entry.titleId }).lean();
  await Collection.updateMany({ titleIds: entry.titleId }, { $pull: { titleIds: entry.titleId } });
  const title = (await Title.findById(entry.titleId).lean<TitleDoc>())!;
  return {
    type: title.type as RemovedEntry["type"],
    tmdbId: title.tmdbId,
    status: entry.status as Status,
    rating: entry.rating ?? null,
    notes: entry.notes,
    watchedDates: entry.watchedDates,
    createdAt: entry.createdAt.toISOString(),
    episodes: entry.episodes ?? [],
    collections: holding.map((c) => ({
      id: String(c._id),
      index: c.titleIds.findIndex((id) => id.equals(entry.titleId)),
    })),
  };
}

export async function restoreEntry(removed: z.infer<typeof restoreBody>) {
  await connect();
  const { type, tmdbId, collections, createdAt, ...rest } = removed;
  const title = await Title.findOne({ type, tmdbId }).lean<TitleDoc>();
  if (!title) throw notFound("Title");
  try {
    await LibraryEntry.create({ ...rest, titleId: title._id, createdAt: new Date(createdAt) });
  } catch (error) {
    if (isDuplicate(error)) throw new HttpError(409, "This title is already back in your library");
    throw error;
  }
  for (const { id, index } of collections) {
    await Collection.updateOne(
      { _id: id, titleIds: { $ne: title._id } },
      { $push: { titleIds: { $each: [title._id], $position: index } } },
    );
  }
  return (await findEntry(String(title._id)))!;
}
