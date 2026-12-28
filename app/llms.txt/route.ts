import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

export const GET = () =>
  new Response(
    `# ${SITE_NAME}

> ${SITE_DESCRIPTION} A private library for one person, with statuses, ratings, watch dates, notes and collections. Title details come from TMDB.

## Pages

- [Home](${SITE_URL}/): a suggestion from the watchlist, the next episodes to watch, and recently added titles
- [Discover](${SITE_URL}/discover): suggestions based on ratings, and what is trending
- [Library](${SITE_URL}/library): every saved title, with filters
- [Collections](${SITE_URL}/collections): titles grouped into lists
- [Stats](${SITE_URL}/stats): counts, hours, genres, actors and months
- [Import and export](${SITE_URL}/import): Letterboxd and IMDb files in, CSV out
`,
    { headers: { "Content-Type": "text/plain; charset=utf-8" } },
  );
