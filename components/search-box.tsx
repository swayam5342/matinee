"use client";

import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { refKey, STATUS_LABEL, titlePath, TYPE_LABEL, type LibraryItem, type SearchResult } from "@/lib/types";
import { Poster } from "./poster";
import { StatusIcon } from "./status";
import { useSave } from "./use-save";

export function SearchBox({ large = false, autoFocus = false }: { large?: boolean; autoFocus?: boolean }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<{ query: string; results: SearchResult[]; error?: string } | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const save = useSave();

  const q = query.trim();
  useEffect(() => {
    if (!q) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { results } = await api<{ results: SearchResult[] }>(
          `/search?q=${encodeURIComponent(q)}`,
          "GET",
          undefined,
          abort.signal,
        );
        setFound({ query: q, results });
      } catch (error) {
        if (!abort.signal.aborted) setFound({ query: q, results: [], error: messageOf(error) });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [q]);

  // Close when a result has been opened.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
    setQuery("");
    setFound(null);
  }

  const results = found?.query === q ? found.results : [];
  const message = !found || found.query !== q ? "Searching" : (found.error ?? (results.length ? "" : `Nothing found for "${q}". Check the spelling, or paste an IMDb link.`));

  async function add(result: SearchResult) {
    setSaving(refKey(result));
    const item: LibraryItem | null = await save({ type: result.type, tmdbId: result.tmdbId }, `${result.title} added to your watchlist`);
    setSaving(null);
    if (!item) return;
    setFound((f) => f && { ...f, results: f.results.map((r) => (refKey(r) === refKey(result) ? { ...r, status: item.status } : r)) });
    router.refresh();
  }

  return (
    <div
      ref={root}
      className="relative w-full"
      onBlur={(e) => !root.current?.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <form
        role="search"
        className="relative"
        onSubmit={(e) => {
          e.preventDefault();
          if (results[0]) router.push(titlePath(results[0]));
        }}
      >
        <Search size={20} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          name="q"
          autoComplete="off"
          autoFocus={autoFocus}
          maxLength={200}
          aria-label="Search movies and series"
          placeholder="Search movies and series"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          className={`field pl-11 ${large ? "h-14 text-lg" : ""}`}
        />
      </form>
      {open && q && (
        // tabIndex keeps focus inside when empty space in the list is clicked.
        <div
          tabIndex={-1}
          className="absolute inset-x-0 top-full z-40 mt-1 max-h-[70dvh] overflow-y-auto rounded-2xl border border-line bg-panel p-1.5 shadow-2xl"
        >
          <p role="status" className={message ? "p-4" : "sr-only"}>
            {message || `${results.length} results`}
          </p>
          <ul>
            {results.map((r) => (
              <li key={refKey(r)} className="flex items-center gap-3 rounded-xl p-2 hover:bg-raised">
                <Link href={titlePath(r)} prefetch={false} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="w-11 shrink-0 overflow-hidden rounded-md">
                    <Poster path={r.poster} title={r.title} size={92} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{r.title}</span>
                    <span className="text-sm text-muted">
                      {TYPE_LABEL[r.type]}
                      {r.year && `, ${r.year}`}
                    </span>
                  </span>
                </Link>
                {r.status ? (
                  <span className="flex items-center gap-1.5 px-2 text-sm">
                    <StatusIcon status={r.status} />
                    {STATUS_LABEL[r.status]}
                  </span>
                ) : (
                  <button
                    className="button button-quiet shrink-0"
                    disabled={saving === refKey(r)}
                    aria-label={`Add ${r.title} to watchlist`}
                    onClick={() => add(r)}
                  >
                    <Plus size={18} aria-hidden />
                    Add
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
