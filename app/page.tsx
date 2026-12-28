import { Info } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ItemGrid } from "@/components/item-grid";
import { Backdrop, Poster } from "@/components/poster";
import { RefreshButton } from "@/components/refresh-button";
import { SearchBox } from "@/components/search-box";
import { Suggestions } from "@/components/suggestions";
import { UpNextRow } from "@/components/up-next-row";
import { trending } from "@/lib/discover";
import { airDay, airedThisWeek } from "@/lib/episodes";
import { listLibrary, listQuery, randomFromWatchlist } from "@/lib/library";
import { following } from "@/lib/progress";
import { localToday, titlePath, TYPE_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Its own part of the page, because checking for new episodes may need TMDB. */
async function Following() {
  const today = localToday();
  const series = await following();
  const ready = series.flatMap(({ next, ...s }) => (next ? [{ ...s, next }] : []));
  const coming = series
    .flatMap(({ entryId, title }) => {
      const { airDate, season, episode } = title.nextAir ?? {};
      return airDate && airDate >= today ? [{ entryId, title, airDate, season, episode }] : [];
    })
    .sort((a, b) => a.airDate.localeCompare(b.airDate));
  return (
    <>
      {ready.length > 0 && (
        <section aria-labelledby="continue">
          <h2 id="continue" className="section-title mb-4">
            Continue watching
          </h2>
          <UpNextRow
            rows={ready.map(({ entryId, title, next }) => ({
              entryId,
              next,
              href: titlePath(title),
              title: title.title,
              image: title.backdrop,
              fresh: airedThisWeek(title.lastAired?.airDate, today),
            }))}
          />
        </section>
      )}
      {coming.length > 0 && (
        <section aria-labelledby="coming">
          <h2 id="coming" className="section-title mb-4">
            New episodes coming up
          </h2>
          <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2 xl:grid-cols-3">
            {coming.map(({ entryId, title, airDate, season, episode }) => (
              <li key={entryId}>
                <Link href={titlePath(title)} className="-mx-2 flex items-center gap-4 rounded-xl p-2 hover:bg-panel">
                  <span className="w-12 shrink-0 overflow-hidden rounded-md">
                    <Poster path={title.poster} title={title.title} size={92} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{title.title}</span>
                    <span className="block text-sm">{airDay(airDate, today)}</span>
                    <span className="block text-sm text-muted">
                      Season {season}, episode {episode}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

async function Trending() {
  const titles = await trending().catch((error) => {
    console.error(error);
    return [];
  });
  if (!titles.length) return null;
  return (
    <section aria-labelledby="trending" className="page">
      <h2 id="trending" className="section-title mb-4">
        Trending this week
      </h2>
      <Suggestions initial={titles} empty="That was all of them." />
    </section>
  );
}

export default async function Home() {
  const [{ items }, pick] = await Promise.all([listLibrary(listQuery.parse({})), randomFromWatchlist()]);
  if (!items.length) {
    return (
      <>
        <div className="page">
          <div className="max-w-xl py-8 sm:py-14">
            <h1 className="text-4xl sm:text-5xl">Start your library</h1>
            <p className="mt-3 mb-6 text-lg text-muted">Search for something you have seen, or want to see, and add it.</p>
            <SearchBox large />
            <p className="mt-6">
              Already keep a list elsewhere?{" "}
              <Link href="/import" className="link">
                Import from Letterboxd or IMDb
              </Link>
            </p>
          </div>
        </div>
        <Suspense>
          <Trending />
        </Suspense>
      </>
    );
  }
  return (
    <>
      {pick && (
        <section aria-labelledby="pick" className="relative isolate flex min-h-[min(58dvh,32rem)] items-end">
          <Backdrop path={pick.title.backdrop} />
          <div className="page !pb-8">
            <p className="font-medium text-muted">From your watchlist</p>
            <h1 id="pick" className="mt-2 max-w-3xl text-4xl break-words sm:text-6xl">
              {pick.title.title}
            </h1>
            <p className="mt-3 text-muted">
              {TYPE_LABEL[pick.title.type]}
              {pick.title.year && `, ${pick.title.year}`}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={titlePath(pick.title)} className="button">
                <Info size={18} aria-hidden />
                View details
              </Link>
              <RefreshButton>Pick another</RefreshButton>
            </div>
          </div>
        </section>
      )}
      <div className="page grid gap-10">
        <Suspense>
          <Following />
        </Suspense>
        <section aria-labelledby="recent">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="recent" className="section-title">
              Recently added
            </h2>
            <Link href="/library" className="link text-sm">
              See all
            </Link>
          </div>
          <ItemGrid key={items.map((i) => i.id + i.status).join()} initial={items.slice(0, 12)} />
        </section>
      </div>
    </>
  );
}
