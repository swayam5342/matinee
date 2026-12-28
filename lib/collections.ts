import { z } from "zod";
import { Collection, connect, isDuplicate, LibraryEntry, Title, type CollectionDoc, type EntryDoc, type TitleDoc } from "./db";
import { HttpError, notFound, objectId } from "./http";
import { toItem } from "./library";
import type { CollectionSummary, LibraryItem } from "./types";

const name = z.string().trim().min(1, "Give the collection a name").max(80);
export const createBody = z.object({ name });
export const updateBody = z
  .object({ name, titleIds: z.array(objectId).max(5000) })
  .partial()
  .strict();

const summarize = (c: CollectionDoc, posters: string[] = []): CollectionSummary => ({
  id: String(c._id),
  name: c.name,
  titleIds: c.titleIds.map(String),
  posters,
});

const nameTaken = (error: unknown): never => {
  if (isDuplicate(error)) throw new HttpError(409, "You already have a collection with that name");
  throw error;
};

export async function listCollections(): Promise<CollectionSummary[]> {
  await connect();
  const rows = await Collection.find({}).sort({ createdAt: -1 }).lean<CollectionDoc[]>();
  const firstIds = rows.flatMap((c) => c.titleIds.slice(0, 4));
  const titles = await Title.find({ _id: { $in: firstIds } }, { poster: 1 }).lean<TitleDoc[]>();
  const poster = new Map(titles.map((t) => [String(t._id), t.poster]));
  return rows.map((c) =>
    summarize(
      c,
      c.titleIds.slice(0, 4).flatMap((id) => poster.get(String(id)) ?? []),
    ),
  );
}

export async function getCollection(id: string) {
  await connect();
  if (!objectId.safeParse(id).success) return null;
  const row = await Collection.findOne({ _id: id }).lean<CollectionDoc>();
  if (!row) return null;
  const [titles, entries] = await Promise.all([
    Title.find({ _id: { $in: row.titleIds } }).lean<TitleDoc[]>(),
    LibraryEntry.find({ titleId: { $in: row.titleIds } }).lean<EntryDoc[]>(),
  ]);
  const titleOf = new Map(titles.map((t) => [String(t._id), t]));
  const entryOf = new Map(entries.map((e) => [String(e.titleId), e]));
  const items = row.titleIds.flatMap((titleId): LibraryItem[] => {
    const t = titleOf.get(String(titleId));
    const e = entryOf.get(String(titleId));
    if (!t || !e) return [];
    return [toItem(e, t)];
  });
  return { ...summarize(row), items };
}

export async function createCollection(input: z.infer<typeof createBody>) {
  await connect();
  const row = await Collection.create({ name: input.name }).catch(nameTaken);
  return summarize(row);
}

export async function updateCollection(id: string, patch: z.infer<typeof updateBody>) {
  await connect();
  const current = await Collection.findOne({ _id: id }).lean<CollectionDoc>();
  if (!current) throw notFound("Collection");
  const filter: Record<string, unknown> = { _id: id };
  if (patch.titleIds) {
    const same = [...patch.titleIds].sort().join() === current.titleIds.map(String).sort().join();
    if (!same) throw new HttpError(409, "This collection has changed. Reload the page and try again.");
    // Only write the new order if nothing was added or removed since the check above.
    filter.titleIds = current.titleIds;
  }
  const row = await Collection.findOneAndUpdate(filter, { $set: patch }, { returnDocument: "after" })
    .lean<CollectionDoc>()
    .catch(nameTaken);
  if (!row) throw new HttpError(409, "This collection has changed. Reload the page and try again.");
  return summarize(row);
}

export async function deleteCollection(id: string) {
  await connect();
  const { deletedCount } = await Collection.deleteOne({ _id: id });
  if (!deletedCount) throw notFound("Collection");
}

/** Everything in a collection is also in the library, so this saves the title first when needed. */
export async function addToCollection(id: string, titleId: string) {
  await connect();
  if (!(await Collection.exists({ _id: id }))) throw notFound("Collection");
  if (!(await Title.exists({ _id: titleId }))) throw notFound("Title");
  await LibraryEntry.updateOne({ titleId }, {}, { upsert: true, setDefaultsOnInsert: true });
  await Collection.updateOne({ _id: id }, { $addToSet: { titleIds: titleId } });
}

export async function removeFromCollection(id: string, titleId: string) {
  await connect();
  const { matchedCount } = await Collection.updateOne({ _id: id }, { $pull: { titleIds: titleId } });
  if (!matchedCount) throw notFound("Collection");
}
