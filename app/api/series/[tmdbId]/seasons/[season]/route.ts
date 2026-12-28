import { z } from "zod";
import { notFound, route } from "@/lib/http";
import { fetchSeason } from "@/lib/tmdb";

const number = z.coerce.number().int().min(0);

export const GET = route(async (_req, { tmdbId, season }) => {
  const episodes = await fetchSeason(number.parse(tmdbId), number.parse(season));
  if (!episodes) throw notFound("Season");
  return { episodes };
});
