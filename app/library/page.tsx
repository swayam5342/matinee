import { ArrowDownUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LibraryFilters } from "@/components/library-filters";
import { LibraryList } from "@/components/library-list";
import { libraryGenres, listLibrary, listQuery } from "@/lib/library";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = { ...listQuery.parse(await searchParams), offset: 0 };
  const [{ items, hasMore }, genres] = await Promise.all([listLibrary(query), libraryGenres()]);
  const { status, type, genre, q, sort } = query;
  const filters = { status, type, genre, q, sort: sort === "added" ? undefined : sort };
  const params = new URLSearchParams(Object.entries(filters).flatMap(([k, v]) => (v ? [[k, v]] : []))).toString();
  return (
    <div className="page">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Library</h1>
        <Link href="/import" className="button button-quiet">
          <ArrowDownUp size={18} aria-hidden />
          Import or export
        </Link>
      </div>
      <LibraryFilters params={params} genres={genres} />
      <LibraryList
        key={`${params}|${items.map((i) => i.id + i.status + i.rating).join()}`}
        params={params}
        status={status}
        initial={items}
        initialHasMore={hasMore}
      />
    </div>
  );
}
