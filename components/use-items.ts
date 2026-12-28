"use client";

import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import { statusChange, type LibraryItem, type RemovedEntry, type Status } from "@/lib/types";
import { useToast } from "./toast";

/** A list of library items whose changes show at once and are put back if saving fails. */
export function useItems(initial: LibraryItem[]) {
  const [items, setItems] = useState(initial);
  const toast = useToast();

  const replace = (next: LibraryItem) => setItems((all) => all.map((i) => (i.id === next.id ? next : i)));
  const insert = (item: LibraryItem, index: number) =>
    setItems((all) => (all.some((i) => i.id === item.id) ? all : all.toSpliced(index, 0, item)));

  /** keep: whether the item still belongs in this list with its new status. */
  async function setStatus(item: LibraryItem, status: Status, keep = true) {
    const index = items.indexOf(item);
    const patch = statusChange(status, item.watchedDates);
    if (keep) replace({ ...item, ...patch });
    else setItems((all) => all.filter((i) => i.id !== item.id));
    try {
      await api(`/library/${item.id}`, "PATCH", patch);
    } catch (error) {
      if (keep) replace(item);
      else insert(item, index);
      toast(messageOf(error));
    }
  }

  async function remove(item: LibraryItem) {
    const index = items.indexOf(item);
    setItems((all) => all.filter((i) => i.id !== item.id));
    try {
      const { removed } = await api<{ removed: RemovedEntry }>(`/library/${item.id}`, "DELETE");
      toast(`${item.title.title} removed`, {
        label: "Undo",
        run: async () => {
          try {
            const restored = await api<{ item: LibraryItem }>("/library/restore", "POST", removed);
            insert(restored.item, index);
          } catch (error) {
            toast(messageOf(error));
          }
        },
      });
    } catch (error) {
      insert(item, index);
      toast(messageOf(error));
    }
  }

  return { items, setItems, setStatus, remove };
}
