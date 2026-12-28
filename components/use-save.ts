"use client";

import { useCallback } from "react";
import { api, messageOf } from "@/lib/client";
import type { EntryFields, LibraryItem, TitleRef } from "@/lib/types";
import { useToast } from "./toast";

/** Adds a title, or updates the given fields when it is already saved. Returns null when saving failed. */
export function useSave() {
  const toast = useToast();
  return useCallback(
    async (request: TitleRef & Partial<EntryFields>, success: string): Promise<LibraryItem | null> => {
      try {
        const { item } = await api<{ item: LibraryItem }>("/library", "POST", request);
        toast(success);
        return item;
      } catch (error) {
        toast(messageOf(error));
        return null;
      }
    },
    [toast],
  );
}
