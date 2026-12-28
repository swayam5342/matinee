import { z } from "zod";
import { route } from "@/lib/http";
import { savedStatuses } from "@/lib/library";
import { searchTitles } from "@/lib/tmdb";
import { refKey, type SearchResult } from "@/lib/types";

export const GET = route(async (req) => {
  const q = z.string().trim().min(1).max(200).parse(new URL(req.url).searchParams.get("q"));
  const found = await searchTitles(q);
  const statuses = await savedStatuses(found);
  const results: SearchResult[] = found.map((t) => ({ ...t, status: statuses.get(refKey(t)) ?? null }));
  return { results };
});
