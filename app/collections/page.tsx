import type { Metadata } from "next";
import Link from "next/link";
import { NewCollection } from "@/components/new-collection";
import { Poster } from "@/components/poster";
import { listCollections } from "@/lib/collections";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Collections" };

export default async function CollectionsPage() {
  const collections = await listCollections();
  return (
    <div className="page">
      <h1 className="page-title">Collections</h1>
      <NewCollection />
      {collections.length === 0 && (
        <p>You have no collections yet. Name one above, then add titles to it from your library.</p>
      )}
      <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {collections.map((c) => (
          <li key={c.id}>
            <Link href={`/collections/${c.id}`} className="block hover:underline">
              <span className="grid aspect-8/3 grid-cols-4 overflow-hidden rounded-xl bg-raised" aria-hidden>
                {c.posters.map((p) => (
                  <Poster key={p} path={p} title="" />
                ))}
              </span>
              <span className="mt-3 block text-lg leading-snug font-semibold break-words">{c.name}</span>
            </Link>
            <p className="mt-1 text-muted">
              {c.titleIds.length} {c.titleIds.length === 1 ? "title" : "titles"}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
