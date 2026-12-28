"use client";

import { ArrowLeft, ArrowRight, FolderMinus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/client";
import type { LibraryItem } from "@/lib/types";
import { Modal } from "./modal";
import { GRID, TitleCard } from "./title-card";
import { useToast } from "./toast";
import { useItems } from "./use-items";

export function CollectionView({ id, name, initial }: { id: string; name: string; initial: LibraryItem[] }) {
  const { items, setItems, setStatus } = useItems(initial);
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();

  function open(which: typeof dialog) {
    setError("");
    setDialog(which);
  }

  async function rename(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      await api(`/collections/${id}`, "PATCH", { name: new FormData(e.currentTarget).get("name") });
      setDialog(null);
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    }
  }

  async function removeCollection() {
    try {
      await api(`/collections/${id}`, "DELETE");
      router.push("/collections");
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    }
  }

  /** Shows the new list now, and puts the old one back if saving fails. */
  async function update(next: LibraryItem[], request: () => Promise<unknown>) {
    const before = items;
    setItems(next);
    setBusy(true);
    try {
      await request();
    } catch (err) {
      setItems(before);
      toast(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  function move(index: number, by: -1 | 1) {
    const next = items.toSpliced(index, 1).toSpliced(index + by, 0, items[index]);
    update(next, () => api(`/collections/${id}`, "PATCH", { titleIds: next.map((i) => i.title.id) }));
  }

  const removeItem = (item: LibraryItem) =>
    update(
      items.filter((i) => i.id !== item.id),
      () => api(`/collections/${id}/titles?titleId=${item.title.id}`, "DELETE"),
    );

  return (
    <div className="page">
      <h1 className="page-title break-words">{name}</h1>
      <div className="mt-2 mb-8 flex flex-wrap items-center gap-x-5 text-muted">
        <p>
          {items.length} {items.length === 1 ? "title" : "titles"}
        </p>
        <button className="link min-h-11" onClick={() => open("rename")}>
          Rename
        </button>
        <button className="link min-h-11" onClick={() => open("delete")}>
          Delete collection
        </button>
      </div>
      {items.length === 0 && (
        <p>This collection is empty. Open the menu on any title in your library to add it here.</p>
      )}
      <ul className={GRID}>
        {items.map((item, i) => (
          <TitleCard
            key={item.id}
            item={item}
            onStatus={(s) => setStatus(item, s)}
            actions={[
              { label: "Move earlier", icon: ArrowLeft, run: () => move(i, -1), disabled: busy || i === 0 },
              { label: "Move later", icon: ArrowRight, run: () => move(i, 1), disabled: busy || i === items.length - 1 },
              { label: "Take out of this collection", icon: FolderMinus, run: () => removeItem(item), disabled: busy },
            ]}
          />
        ))}
      </ul>
      {dialog === "rename" && (
        <Modal title="Rename collection" onClose={() => setDialog(null)}>
          <form onSubmit={rename}>
            <input name="name" required maxLength={80} defaultValue={name} className="field" aria-label="Collection name" />
            <p role="alert" className="mt-2 text-gold empty:hidden">
              {error}
            </p>
            <div className="mt-5 flex gap-3">
              <button className="button">Rename</button>
              <button type="button" className="button button-quiet" onClick={() => setDialog(null)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
      {dialog === "delete" && (
        <Modal title="Delete this collection?" onClose={() => setDialog(null)}>
          <p>The titles in it stay in your library. This cannot be undone.</p>
          <p role="alert" className="mt-2 text-gold empty:hidden">
            {error}
          </p>
          <div className="mt-5 flex gap-3">
            <button className="button" onClick={removeCollection}>
              Delete collection
            </button>
            <button className="button button-quiet" onClick={() => setDialog(null)}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
