"use client";

import { Bookmark, Check, Folder, FolderPlus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import {
  localToday,
  statusChange,
  type EntryFields,
  type LibraryItem,
  type RemovedEntry,
  type TitleSummary,
} from "@/lib/types";
import { CollectionDialog } from "./collection-dialog";
import { StarRating } from "./star-rating";
import { StatusPicker } from "./status";
import { useToast } from "./toast";
import { useSave } from "./use-save";

const showDate = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { dateStyle: "long" });

export function EntryPanel({
  title,
  initial,
  collections,
}: {
  title: TitleSummary;
  initial: LibraryItem | null;
  collections: { id: string; name: string }[];
}) {
  const [item, setItem] = useState(initial);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [choosing, setChoosing] = useState(false);
  const saved = useRef(initial);
  const queue = useRef(Promise.resolve());
  const waiting = useRef(0);

  // Ticking an episode can change the status, which arrives here as a new initial entry.
  const [lastInitial, setLastInitial] = useState(initial);
  if (lastInitial !== initial) {
    setLastInitial(initial);
    setItem(initial);
  }
  useEffect(() => {
    saved.current = initial;
  }, [initial]);

  const save = useSave();
  const toast = useToast();
  const router = useRouter();
  const ref = { type: title.type, tmdbId: title.tmdbId };

  /** Shows the change now and saves in order. When the last save settles, shows what the server has. */
  function change(patch: Partial<EntryFields>, message?: string) {
    if (!item) {
      queue.current = queue.current.then(async () => {
        const created = await save({ ...ref, ...patch }, message ?? "Saved to your library");
        if (created) {
          saved.current = created;
          setItem(created);
          router.refresh();
        }
      });
      return;
    }
    setItem({ ...item, ...patch });
    waiting.current++;
    queue.current = queue.current.then(async () => {
      try {
        const res = await api<{ item: LibraryItem }>(`/library/${item.id}`, "PATCH", patch);
        saved.current = res.item;
        if (message) toast(message);
      } catch (error) {
        toast(messageOf(error));
      }
      if (--waiting.current === 0) setItem(saved.current);
    });
  }

  async function remove() {
    await queue.current;
    try {
      const { removed } = await api<{ removed: RemovedEntry }>(`/library/${item!.id}`, "DELETE");
      setItem(null);
      setNotes("");
      router.refresh();
      toast(`${title.title} removed`, {
        label: "Undo",
        run: async () => {
          try {
            await api("/library/restore", "POST", removed);
            router.refresh();
          } catch (error) {
            toast(messageOf(error));
          }
        },
      });
    } catch (error) {
      toast(messageOf(error));
    }
  }

  const panel = "grid gap-6 rounded-2xl bg-panel p-5";
  if (!item) {
    return (
      <section aria-label="Add to library" className={panel}>
        <button className="button" onClick={() => change({}, "Added to your watchlist")}>
          <Bookmark size={18} aria-hidden />
          Add to watchlist
        </button>
        <button className="button button-quiet -mt-3" onClick={() => change(statusChange("watched"), "Marked as watched")}>
          <Check size={18} aria-hidden />I have watched it
        </button>
      </section>
    );
  }

  const dates = item.watchedDates;
  return (
    <section aria-label="Your entry" className={panel}>
      <StatusPicker status={item.status} onChange={(s) => change(statusChange(s, dates))} />
      <StarRating value={item.rating} onChange={(rating) => change({ rating })} />
      <div>
        <h2 className="text-sm text-muted">Dates watched</h2>
        <ul>
          {dates.map((d) => (
            <li key={d} className="flex items-center justify-between">
              <span suppressHydrationWarning>{showDate(d)}</span>
              <button
                className="-mr-3 flex size-11 items-center justify-center rounded-full text-muted hover:bg-raised hover:text-ink"
                aria-label={`Remove ${showDate(d)}`}
                suppressHydrationWarning
                onClick={() => change({ watchedDates: dates.filter((x) => x !== d) })}
              >
                <X size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const date = String(new FormData(e.currentTarget).get("date"));
            if (date && !dates.includes(date)) change({ watchedDates: [...dates, date].sort() });
            e.currentTarget.reset();
          }}
        >
          <input type="date" name="date" required className="field" aria-label="Date watched" onFocus={(e) => (e.target.max = localToday())} />
          <button className="button button-quiet shrink-0">Add</button>
        </form>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          change({ notes }, "Notes saved");
        }}
      >
        <label htmlFor="notes" className="text-sm font-semibold text-muted">
          Notes
        </label>
        <textarea
          id="notes"
          rows={3}
          maxLength={5000}
          className="field mt-2"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        {notes !== item.notes && <button className="button mt-2">Save notes</button>}
      </form>
      <div className="grid gap-1 border-t border-line pt-3">
        {collections.map((c) => (
          <Link key={c.id} className="menu-row -mx-3 w-auto" href={`/collections/${c.id}`}>
            <Folder size={20} aria-hidden />
            {c.name}
          </Link>
        ))}
        <button className="menu-row -mx-3 w-auto" onClick={() => setChoosing(true)}>
          <FolderPlus size={20} aria-hidden />
          Add to a collection
        </button>
        <button className="menu-row -mx-3 w-auto" onClick={remove}>
          <Trash2 size={20} aria-hidden />
          Remove from library
        </button>
      </div>
      {choosing && <CollectionDialog title={title} onClose={() => setChoosing(false)} />}
    </section>
  );
}
