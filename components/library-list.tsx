"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { LibraryItem, Status } from "@/lib/types";
import { GRID, TitleCard } from "./title-card";
import { useItems } from "./use-items";

export function LibraryList({
  params,
  status,
  initial,
  initialHasMore,
}: {
  params: string;
  status?: Status;
  initial: LibraryItem[];
  initialHasMore: boolean;
}) {
  const { items, setItems, setStatus, remove } = useItems(initial);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [error, setError] = useState("");
  const loading = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const count = items.length;

  const loadMore = useCallback(async () => {
    if (loading.current) return;
    loading.current = true;
    setError("");
    try {
      const next = await api<{ items: LibraryItem[]; hasMore: boolean }>(`/library?${params}&offset=${count}`);
      setItems((all) => [...all, ...next.items.filter((n) => !all.some((i) => i.id === n.id))]);
      setHasMore(next.hasMore);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      loading.current = false;
    }
  }, [params, count, setItems]);

  // Re-observing after each page also loads the next one when the end is still in view.
  useEffect(() => {
    if (!hasMore || error) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && loadMore(), { rootMargin: "600px" });
    observer.observe(end.current!);
    return () => observer.disconnect();
  }, [hasMore, error, loadMore]);

  if (!items.length && !hasMore) {
    return params ? (
      <p>
        Nothing in your library matches.{" "}
        <Link href="/library" className="link">
          Clear the filters
        </Link>
      </p>
    ) : (
      <p>
        Your library is empty. Search for a title above, or{" "}
        <Link href="/import" className="link">
          import from Letterboxd or IMDb
        </Link>
        .
      </p>
    );
  }

  return (
    <>
      <ul className={GRID}>
        {items.map((item) => (
          <TitleCard
            key={item.id}
            item={item}
            onStatus={(s) => setStatus(item, s, !status || s === status)}
            actions={[{ label: "Remove from library", icon: Trash2, run: () => remove(item) }]}
          />
        ))}
      </ul>
      <div ref={end} className="py-8 text-center text-muted" role="status">
        {error ? (
          <>
            <p className="mb-3">{error}</p>
            <button className="button" onClick={loadMore}>
              Load more
            </button>
          </>
        ) : (
          hasMore && "Loading more"
        )}
      </div>
    </>
  );
}
