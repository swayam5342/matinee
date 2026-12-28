"use client";

import { Trash2 } from "lucide-react";
import type { LibraryItem } from "@/lib/types";
import { GRID, TitleCard } from "./title-card";
import { useItems } from "./use-items";

export function ItemGrid({ initial }: { initial: LibraryItem[] }) {
  const { items, setStatus, remove } = useItems(initial);
  return (
    <ul className={GRID}>
      {items.map((item) => (
        <TitleCard
          key={item.id}
          item={item}
          onStatus={(s) => setStatus(item, s)}
          actions={[{ label: "Remove from library", icon: Trash2, run: () => remove(item) }]}
        />
      ))}
    </ul>
  );
}
