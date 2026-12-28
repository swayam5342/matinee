import type { EpisodeRef, TitleDetails } from "./types";

type Series = Pick<TitleDetails, "seasons"> & { lastAired: EpisodeRef | null };

export const episodeKey = (season: number, episode: number) => `${season}x${episode}`;

const parse = (key: string): EpisodeRef => {
  const [season, episode] = key.split("x").map(Number);
  return { season, episode };
};
const compare = (a: EpisodeRef, b: EpisodeRef) => a.season - b.season || a.episode - b.episode;
const regular = (watched: string[]) => watched.map(parse).filter((e) => e.season > 0);

/** The episode after the furthest one watched, or null when it has not aired yet. Specials are ignored. */
export function nextEpisode({ seasons, lastAired }: Series, watched: string[]): EpisodeRef | null {
  if (!lastAired) return null;
  const last = regular(watched).sort(compare).at(-1);
  const current = last && seasons.find((s) => s.number === last.season);
  let next: EpisodeRef;
  if (last && current && last.episode < current.episodes) {
    // shortcut: assumes episodes are numbered from 1 in each season; read the season's own list if a show breaks this.
    next = { season: last.season, episode: last.episode + 1 };
  } else {
    const season = seasons
      .filter((s) => s.number > (last?.season ?? 0) && s.episodes > 0)
      .sort((a, b) => a.number - b.number)[0];
    if (!season) return null;
    next = { season: season.number, episode: 1 };
  }
  return compare(next, lastAired) <= 0 ? next : null;
}

export function allWatched({ seasons }: Pick<Series, "seasons">, watched: string[]) {
  const total = seasons.filter((s) => s.number > 0).reduce((sum, s) => sum + s.episodes, 0);
  return total > 0 && regular(watched).length >= total;
}

const daysUntil = (date: string, today: string) => Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

/** Whether an episode came out today or in the six days before. */
export const airedThisWeek = (date: string | null | undefined, today: string) => {
  const days = date ? daysUntil(date, today) : NaN;
  return days <= 0 && days > -7;
};

/** "Today", "Tomorrow" or a date. */
export function airDay(date: string, today: string) {
  const days = daysUntil(date, today);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return new Date(date).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    ...(sameYear ? { weekday: "long" } : { year: "numeric" }),
  });
}
