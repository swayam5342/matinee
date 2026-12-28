export const STATUSES = ["watchlist", "watching", "watched", "dropped"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  watchlist: "Watchlist",
  watching: "Watching",
  watched: "Watched",
  dropped: "Dropped",
};

export const TITLE_TYPES = ["movie", "series"] as const;
export type TitleType = (typeof TITLE_TYPES)[number];
export const TYPE_LABEL: Record<TitleType, string> = { movie: "Movie", series: "Series" };

export const SORTS = ["added", "title", "year", "rating"] as const;
export type Sort = (typeof SORTS)[number];

export interface TitleRef {
  type: TitleType;
  tmdbId: number;
}

export interface TitleSummary extends TitleRef {
  id: string;
  title: string;
  year: string;
  poster: string | null;
  backdrop: string | null;
}

export interface TitleDetails extends TitleSummary {
  imdbId: string | null;
  genres: string[];
  plot: string;
  runtime: number | null;
  publicRating: number | null;
  cast: { name: string; character: string; photo: string | null }[];
  trailer: string | null;
  /** Series only. Season 0 holds specials. */
  seasons: Season[];
  lastAired: AiredEpisode | null;
  nextAir: AiredEpisode | null;
}

export interface Season {
  number: number;
  name: string;
  episodes: number;
}

export interface EpisodeRef {
  season: number;
  episode: number;
}

export interface AiredEpisode extends EpisodeRef {
  /** YYYY-MM-DD */
  airDate: string | null;
}

export interface Episode {
  number: number;
  name: string;
  airDate: string | null;
}

export interface EntryFields {
  status: Status;
  rating: number | null;
  notes: string;
  /** YYYY-MM-DD, oldest first */
  watchedDates: string[];
}

export interface LibraryItem extends EntryFields {
  id: string;
  /** Watched episodes, see episodeKey */
  episodes: string[];
  title: TitleSummary;
}

export interface SearchResult extends Omit<TitleSummary, "id" | "backdrop"> {
  status: Status | null;
}

/** A title that is not in the library yet. */
export interface Suggestion extends Omit<TitleSummary, "id" | "backdrop"> {
  /** The liked title it is based on */
  because: string | null;
}

export interface CollectionSummary {
  id: string;
  name: string;
  titleIds: string[];
  posters: string[];
}

/** Everything needed to undo removing a title from the library. */
export interface RemovedEntry extends EntryFields, TitleRef {
  createdAt: string;
  episodes: string[];
  collections: { id: string; index: number }[];
}

export const refKey = (t: TitleRef) => `${t.type}/${t.tmdbId}`;
export const titlePath = (t: TitleRef) => `/title/${t.type}/${t.tmdbId}`;

/** The user's own calendar date, not UTC. */
export function localToday(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Marking something as watched also records today's date. */
export function statusChange(status: Status, dates: string[] = [], today = localToday()): Partial<EntryFields> {
  if (status !== "watched" || dates.includes(today)) return { status };
  return { status, watchedDates: [...dates, today].sort() };
}
