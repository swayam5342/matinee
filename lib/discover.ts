import type { z } from "zod";
import { connect, Dismissed, LibraryEntry, Title, type EntryDoc, type TitleDoc } from "./db";
import { savedStatuses, type titleRef } from "./library";
import { fetchRecommendations, fetchTrending, type Found } from "./tmdb";
import { refKey, type Suggestion, type TitleRef, type TitleType } from "./types";

const LIKED = 4;
const SOURCES = 20;
const SHOWN = 24;

export interface Source {
  because: string;
  found: Found[];
}

/** Titles suggested by more of the sources come first, then those nearest the top of a list. */
export function rank(sources: Source[]): Suggestion[] {
  const all = new Map<string, { title: Suggestion; votes: number; best: number }>();
  for (const { because, found } of sources)
    found.forEach((title, place) => {
      const seen = all.get(refKey(title));
      if (seen) {
        seen.votes++;
        seen.best = Math.min(seen.best, place);
      } else all.set(refKey(title), { title: { ...title, because }, votes: 1, best: place });
    });
  return [...all.values()].sort((a, b) => b.votes - a.votes || a.best - b.best).map((s) => s.title);
}

/** Leaves out what is in the library or was dismissed. */
async function unseen<T extends TitleRef>(titles: T[]): Promise<T[]> {
  if (!titles.length) return [];
  const [saved, dismissed] = await Promise.all([
    savedStatuses(titles),
    Dismissed.find({ $or: titles.map(({ type, tmdbId }) => ({ type, tmdbId })) }).lean<TitleRef[]>(),
  ]);
  const gone = new Set(dismissed.map(refKey));
  return titles.filter((t) => !saved.has(refKey(t)) && !gone.has(refKey(t)));
}

/** Based on the titles most recently rated highly. Null when there are none. */
export async function recommendations(): Promise<Suggestion[] | null> {
  await connect();
  const liked = await LibraryEntry.find({ rating: { $gte: LIKED } })
    .sort({ updatedAt: -1 })
    .limit(SOURCES)
    .lean<EntryDoc[]>();
  if (!liked.length) return null;
  const titles = await Title.find({ _id: { $in: liked.map((e) => e.titleId) } }).lean<TitleDoc[]>();
  const ordered = liked.flatMap((e) => titles.find((t) => t._id.equals(e.titleId)) ?? []);
  const answers = await Promise.allSettled(
    ordered.map(async (t) => ({
      because: t.title,
      found: await fetchRecommendations({ type: t.type as TitleType, tmdbId: t.tmdbId }),
    })),
  );
  const sources = answers.flatMap((a) => (a.status === "fulfilled" ? [a.value] : []));
  const failed = answers.find((a) => a.status === "rejected");
  if (failed && !sources.length) throw failed.reason;
  return (await unseen(rank(sources))).slice(0, SHOWN);
}

export async function trending(): Promise<Suggestion[]> {
  await connect();
  return (await unseen(await fetchTrending())).map((t) => ({ ...t, because: null }));
}

export async function dismiss({ type, tmdbId }: z.infer<typeof titleRef>) {
  await connect();
  await Dismissed.updateOne({ type, tmdbId }, {}, { upsert: true });
}

export async function undismiss({ type, tmdbId }: z.infer<typeof titleRef>) {
  await connect();
  await Dismissed.deleteOne({ type, tmdbId });
}
