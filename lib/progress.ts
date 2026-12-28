import { z } from "zod";
import { connect, LibraryEntry, Title, type EntryDoc, type TitleDoc } from "./db";
import { allWatched, episodeKey, nextEpisode } from "./episodes";
import { HttpError, notFound } from "./http";
import { findEntry } from "./library";
import { getTitle } from "./titles";
import { fetchSeason } from "./tmdb";
import { localToday, type EpisodeRef, type TitleDetails } from "./types";

const number = z.number().int().min(0).max(9999);
/** Without episodes, the change covers every aired episode of the season. */
export const episodesBody = z
  .object({ season: number, episodes: z.array(number).min(1).max(1000).optional(), watched: z.boolean() })
  .strict();

export async function setEpisodes(entryId: string, { season, episodes, watched }: z.infer<typeof episodesBody>) {
  await connect();
  const entry = await LibraryEntry.findById(entryId).lean<EntryDoc>();
  const title = entry && (await Title.findById(entry.titleId).lean<TitleDoc>());
  if (!title) throw notFound("Library entry");
  if (title.type !== "series") throw new HttpError(400, "Only series have episodes");
  const listed = await fetchSeason(title.tmdbId, season);
  if (!listed) throw notFound("Season");
  const today = localToday();
  const numbers = episodes ?? listed.filter((e) => e.airDate && e.airDate <= today).map((e) => e.number);
  if (!numbers.every((n) => listed.some((e) => e.number === n))) throw notFound("Episode");

  const keys = numbers.map((n) => episodeKey(season, n));
  await LibraryEntry.updateOne(
    { _id: entryId },
    watched ? { $addToSet: { episodes: { $each: keys } } } : { $pull: { episodes: { $in: keys } } },
  );
  if (watched && keys.length)
    await LibraryEntry.updateOne({ _id: entryId, status: "watchlist" }, { $set: { status: "watching" } });
  const item = await findEntry(String(entry.titleId));
  if (!item) throw notFound("Library entry");
  const full = await getTitle({ type: "series", tmdbId: title.tmdbId });
  return { item, finished: watched && item.status !== "watched" && allWatched(full!, item.episodes) };
}

export interface Following {
  entryId: string;
  title: TitleDetails;
  /** The next episode to watch. Null when caught up. */
  next: EpisodeRef | null;
}

/** Every series being watched, most recently touched first. */
export async function following(): Promise<Following[]> {
  await connect();
  const entries = await LibraryEntry.find({ status: "watching" }).sort({ updatedAt: -1 }).lean<EntryDoc[]>();
  const titles = await Title.find({ _id: { $in: entries.map((e) => e.titleId) }, type: "series" }).lean<TitleDoc[]>();
  const rows = await Promise.all(
    entries.map(async (e) => {
      const saved = titles.find((t) => t._id.equals(e.titleId));
      const title = saved && (await getTitle({ type: "series", tmdbId: saved.tmdbId }));
      return title ? { entryId: String(e._id), title, next: nextEpisode(title, e.episodes ?? []) } : null;
    }),
  );
  return rows.filter((r) => r !== null);
}
