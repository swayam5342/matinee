import type { AiredEpisode, Episode, SearchResult, TitleDetails, TitleRef, TitleType } from "./types";

const DAY = 24 * 60 * 60;

const kind = (type: TitleType) => (type === "movie" ? "movie" : "tv");

/** Some networks cut a large share of connections to TMDB at random, and trying again gets through. */
async function fetchRetrying(url: string, init: RequestInit & { signal: AbortSignal }, tries = 8): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (tries <= 1 || init.signal.aborted) throw error;
    return fetchRetrying(url, init, tries - 1);
  }
}

/** Returns null when TMDB has no such record. */
async function tmdb<T>(path: string, params: Record<string, string> = {}, revalidate = 0): Promise<T | null> {
  const key = process.env.TMDB_API_KEY;
  if (!key) throw new Error("TMDB_API_KEY is not set");
  const base = process.env.TMDB_API_URL ?? "https://api.themoviedb.org/3";
  const res = await fetchRetrying(`${base}${path}?${new URLSearchParams({ ...params, api_key: key })}`, {
    signal: AbortSignal.timeout(8000),
    next: { revalidate },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`TMDB answered ${res.status} for ${path}`);
  return res.json();
}

interface TmdbItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
}

const summary = (item: TmdbItem, type: TitleType) => ({
  type,
  tmdbId: item.id,
  title: item.title ?? item.name ?? "Untitled",
  year: (item.release_date ?? item.first_air_date ?? "").slice(0, 4),
  poster: item.poster_path,
});

export type Found = Omit<SearchResult, "status">;

export async function findByImdbId(imdbId: string): Promise<Found[]> {
  const data = await tmdb<{ movie_results: TmdbItem[]; tv_results: TmdbItem[] }>(`/find/${imdbId}`, {
    external_source: "imdb_id",
  });
  return [
    ...(data?.movie_results ?? []).map((i) => summary(i, "movie")),
    ...(data?.tv_results ?? []).map((i) => summary(i, "series")),
  ];
}

/** Accepts a title, an IMDb ID or an IMDb link. */
export async function searchTitles(query: string): Promise<Found[]> {
  const imdbId = query.match(/\btt\d{7,10}\b/)?.[0];
  if (imdbId) return findByImdbId(imdbId);
  const data = await tmdb<{ results: TmdbItem[] }>("/search/multi", { query, include_adult: "false" }, 3600);
  return (data?.results ?? [])
    .flatMap(mixed)
    .slice(0, 8);
}

/** Lists that mix movies and series can also hold people. */
const mixed = (i: TmdbItem): Found[] =>
  i.media_type === "movie" ? [summary(i, "movie")] : i.media_type === "tv" ? [summary(i, "series")] : [];

export async function fetchTrending(): Promise<Found[]> {
  const data = await tmdb<{ results: TmdbItem[] }>("/trending/all/week", {}, DAY);
  return (data?.results ?? []).flatMap(mixed);
}

export async function fetchRecommendations({ type, tmdbId }: TitleRef): Promise<Found[]> {
  const data = await tmdb<{ results: TmdbItem[] }>(`/${kind(type)}/${tmdbId}/recommendations`, {}, DAY);
  return (data?.results ?? []).map((i) => summary(i, type));
}

const plain = (s = "") => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Finds the title for a name and year from an import. Null unless the name is the same and the year at most one off. */
export async function matchTitle(name: string, year: string): Promise<Found | null> {
  const fits = (item: TmdbItem, type: TitleType) => {
    const found = summary(item, type);
    const sameName = [found.title, item.original_title].some((t) => plain(t) === plain(name));
    return sameName && (!year || Math.abs(Number(found.year) - Number(year)) <= 1);
  };
  const movies = await tmdb<{ results: TmdbItem[] }>("/search/movie", { query: name, ...(year && { year }) }, 3600);
  const movie = movies?.results.find((i) => fits(i, "movie"));
  if (movie) return summary(movie, "movie");
  const series = await tmdb<{ results: TmdbItem[] }>("/search/tv", { query: name }, 3600);
  const show = series?.results.find((i) => fits(i, "series"));
  return show ? summary(show, "series") : null;
}

interface TmdbEpisode {
  season_number: number;
  episode_number: number;
  air_date?: string | null;
}

const aired = (e?: TmdbEpisode | null): AiredEpisode | null =>
  e ? { season: e.season_number, episode: e.episode_number, airDate: e.air_date || null } : null;

interface TmdbDetails extends TmdbItem {
  backdrop_path?: string | null;
  seasons?: { season_number: number; name: string; episode_count: number }[];
  last_episode_to_air?: TmdbEpisode | null;
  next_episode_to_air?: TmdbEpisode | null;
  overview?: string;
  genres?: { name: string }[];
  runtime?: number;
  episode_run_time?: number[];
  vote_average?: number;
  vote_count?: number;
  external_ids?: { imdb_id?: string | null };
  credits?: { cast?: { name: string; character?: string; profile_path?: string | null }[] };
  videos?: { results?: { site: string; type: string; key: string }[] };
}

export async function fetchTitle({ type, tmdbId }: TitleRef): Promise<Omit<TitleDetails, "id"> | null> {
  const d = await tmdb<TmdbDetails>(`/${kind(type)}/${tmdbId}`, {
    append_to_response: "credits,videos,external_ids",
  });
  if (!d) return null;
  return {
    ...summary(d, type),
    imdbId: d.external_ids?.imdb_id || null,
    genres: (d.genres ?? []).map((g) => g.name),
    plot: d.overview ?? "",
    runtime: d.runtime || d.episode_run_time?.[0] || null,
    publicRating: d.vote_count ? Math.round((d.vote_average ?? 0) * 10) / 10 : null,
    cast: (d.credits?.cast ?? []).slice(0, 12).map((c) => ({
      name: c.name,
      character: c.character ?? "",
      photo: c.profile_path ?? null,
    })),
    backdrop: d.backdrop_path ?? null,
    seasons: (d.seasons ?? []).map((s) => ({ number: s.season_number, name: s.name, episodes: s.episode_count })),
    lastAired: aired(d.last_episode_to_air),
    nextAir: aired(d.next_episode_to_air),
    trailer: d.videos?.results?.find((v) => v.site === "YouTube" && v.type === "Trailer")?.key ?? null,
  };
}

export async function fetchSeason(tmdbId: number, season: number): Promise<Episode[] | null> {
  const data = await tmdb<{ episodes?: { episode_number: number; name: string; air_date: string | null }[] }>(
    `/tv/${tmdbId}/season/${season}`,
    {},
    DAY,
  );
  return data && (data.episodes ?? []).map((e) => ({ number: e.episode_number, name: e.name, airDate: e.air_date || null }));
}

export const OFFERS = { flatrate: "Stream", free: "Free", ads: "Free with ads", rent: "Rent", buy: "Buy" } as const;
export type Offer = keyof typeof OFFERS;
export type Providers = { link?: string } & Partial<Record<Offer, { provider_name: string; logo_path: string }[]>>;

export async function fetchProviders({ type, tmdbId }: TitleRef, country: string): Promise<Providers | null> {
  const data = await tmdb<{ results?: Record<string, Providers> }>(`/${kind(type)}/${tmdbId}/watch/providers`, {}, DAY);
  return data?.results?.[country] ?? null;
}
