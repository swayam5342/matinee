import { cache } from "react";
import { connect, Title, type TitleDoc } from "./db";
import { fetchTitle } from "./tmdb";
import type { AiredEpisode, TitleDetails, TitleRef, TitleSummary, TitleType } from "./types";

const DAY = 24 * 60 * 60 * 1000;
/** Series get new episodes, so they go stale sooner. */
const MAX_AGE: Record<TitleType, number> = { series: DAY, movie: 7 * DAY };

export const toSummary = (t: TitleDoc): TitleSummary => ({
  id: String(t._id),
  type: t.type as TitleType,
  tmdbId: t.tmdbId,
  title: t.title,
  year: t.year,
  poster: t.poster ?? null,
  backdrop: t.backdrop ?? null,
});

const toAired = (e: TitleDoc["lastAired"]): AiredEpisode | null =>
  e ? { season: e.season!, episode: e.episode!, airDate: e.airDate ?? null } : null;

const toDetails = (t: TitleDoc): TitleDetails => ({
  ...toSummary(t),
  imdbId: t.imdbId ?? null,
  genres: t.genres,
  plot: t.plot,
  runtime: t.runtime ?? null,
  publicRating: t.publicRating ?? null,
  cast: t.cast.map((c) => ({ name: c.name ?? "", character: c.character ?? "", photo: c.photo ?? null })),
  trailer: t.trailer ?? null,
  seasons: (t.seasons ?? []).map((s) => ({ number: s.number!, name: s.name ?? "", episodes: s.episodes ?? 0 })),
  lastAired: toAired(t.lastAired),
  nextAir: toAired(t.nextAir),
});

/** Reads the saved copy, refreshing it when old. A saved copy still works while TMDB is down. */
export async function getTitle({ type, tmdbId }: TitleRef): Promise<TitleDetails | null> {
  await connect();
  const saved = await Title.findOne({ type, tmdbId }).lean<TitleDoc>();
  // Copies saved before the newest field was added lack it entirely.
  const complete = saved?.nextAir !== undefined;
  if (saved && complete && Date.now() - saved.refreshedAt.getTime() < MAX_AGE[type]) return toDetails(saved);
  try {
    const fresh = await fetchTitle({ type, tmdbId });
    if (!fresh) return saved ? toDetails(saved) : null;
    const doc = await Title.findOneAndUpdate(
      { type, tmdbId },
      { $set: { ...fresh, refreshedAt: new Date() } },
      { upsert: true, returnDocument: "after" },
    ).lean<TitleDoc>();
    return toDetails(doc!);
  } catch (error) {
    if (!saved) throw error;
    console.error("Using the saved copy:", error);
    return toDetails(saved);
  }
}

/** For pages: the page and its metadata share one lookup. */
export const getTitleOnce = cache((type: TitleType, tmdbId: number) => getTitle({ type, tmdbId }));
