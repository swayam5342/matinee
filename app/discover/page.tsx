import type { Metadata } from "next";
import { Suspense } from "react";
import { Suggestions } from "@/components/suggestions";
import { recommendations, trending } from "@/lib/discover";
import { refKey } from "@/lib/types";

export const metadata: Metadata = { title: "Discover" };
export const dynamic = "force-dynamic";

const orFailed = <T,>(work: Promise<T>) =>
  work.catch((error) => {
    console.error(error);
    return "failed" as const;
  });
const FAILED = "Could not load these right now. Reload the page to try again.";

async function Lists() {
  const [forYou, popular] = await Promise.all([orFailed(recommendations()), orFailed(trending())]);
  const shown = new Set(Array.isArray(forYou) ? forYou.map(refKey) : []);
  const rest = popular === "failed" ? [] : popular.filter((t) => !shown.has(refKey(t)));
  return (
    <div className="grid gap-12">
      <section aria-labelledby="for-you">
        <h2 id="for-you" className="section-title mb-4">
          Picked for you
        </h2>
        {forYou === "failed" ? (
          <p className="text-muted">{FAILED}</p>
        ) : forYou === null ? (
          <p className="text-muted">Rate something 4 stars or higher, and titles like it appear here.</p>
        ) : (
          <Suggestions initial={forYou} empty="No new suggestions right now. Rate more titles 4 stars or higher to get some." />
        )}
      </section>
      <section aria-labelledby="trending">
        <h2 id="trending" className="section-title mb-4">
          Trending this week
        </h2>
        {popular === "failed" ? (
          <p className="text-muted">{FAILED}</p>
        ) : (
          <Suggestions initial={rest} empty="You have already dealt with everything trending this week." />
        )}
      </section>
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <div className="page">
      <h1 className="page-title mb-6">Discover</h1>
      <Suspense fallback={<p className="text-muted">Finding titles</p>}>
        <Lists />
      </Suspense>
    </div>
  );
}
