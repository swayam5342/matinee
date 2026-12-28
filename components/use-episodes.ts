"use client";

import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { api, messageOf } from "@/lib/client";
import { statusChange, type LibraryItem } from "@/lib/types";
import { useToast } from "./toast";

/** Saves watched episodes. After the last one it offers to mark the series as watched. Throws when saving fails. */
export function useEpisodes() {
  const router = useRouter();
  const toast = useToast();
  return useCallback(
    async (entryId: string, change: { season: number; episodes?: number[]; watched: boolean }) => {
      const { item, finished } = await api<{ item: LibraryItem; finished: boolean }>(
        `/library/${entryId}/episodes`,
        "PUT",
        change,
      );
      if (finished) {
        toast(`That was the last episode of ${item.title.title}`, {
          label: "Mark as watched",
          run: async () => {
            try {
              await api(`/library/${entryId}`, "PATCH", statusChange("watched", item.watchedDates));
              router.refresh();
            } catch (error) {
              toast(messageOf(error));
            }
          },
        });
      }
      router.refresh();
      return item;
    },
    [router, toast],
  );
}
