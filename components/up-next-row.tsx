"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { messageOf } from "@/lib/client";
import type { EpisodeRef } from "@/lib/types";
import { tmdbImage } from "./poster";
import { useToast } from "./toast";
import { useEpisodes } from "./use-episodes";

interface Row {
  entryId: string;
  href: string;
  title: string;
  image: string | null;
  next: EpisodeRef;
  /** An episode came out in the last few days */
  fresh: boolean;
}

export function UpNextRow({ rows }: { rows: Row[] }) {
  const [busy, setBusy] = useState("");
  const saveEpisodes = useEpisodes();
  const toast = useToast();

  async function tick({ entryId, next }: Row) {
    setBusy(entryId);
    try {
      await saveEpisodes(entryId, { season: next.season, episodes: [next.episode], watched: true });
    } catch (error) {
      toast(messageOf(error));
    } finally {
      setBusy("");
    }
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map((row) => (
        <li key={row.entryId} className="flex items-center gap-4 overflow-hidden rounded-2xl bg-panel pr-3">
          <Link href={row.href} className="flex min-w-0 flex-1 items-center gap-4">
            <span className="relative block aspect-video w-32 shrink-0 bg-raised">
              {row.image && <Image unoptimized fill src={tmdbImage(row.image, "w300")} alt="" sizes="8rem" className="object-cover" />}
            </span>
            <span className="min-w-0 py-2">
              <span className="block truncate font-semibold">{row.title}</span>
              <span className="text-sm text-muted">
                Season {row.next.season}, episode {row.next.episode}
              </span>
              {row.fresh && <span className="block text-sm font-medium text-watching">New episode this week</span>}
            </span>
          </Link>
          <button
            className="flex size-11 shrink-0 items-center justify-center rounded-full bg-raised hover:bg-ink hover:text-bg disabled:opacity-50"
            disabled={busy === row.entryId}
            aria-label={`Mark season ${row.next.season}, episode ${row.next.episode} of ${row.title} as watched`}
            onClick={() => tick(row)}
          >
            <Check size={20} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
