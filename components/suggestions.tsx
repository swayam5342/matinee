"use client";

import { Plus, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api, messageOf } from "@/lib/client";
import { refKey, STATUS_LABEL, titlePath, TYPE_LABEL, type Status, type Suggestion } from "@/lib/types";
import { Poster } from "./poster";
import { StatusIcon } from "./status";
import { GRID } from "./title-card";
import { useToast } from "./toast";
import { useSave } from "./use-save";

export function Suggestions({ initial, empty }: { initial: Suggestion[]; empty: string }) {
  const [titles, setTitles] = useState(initial);
  const [saving, setSaving] = useState("");
  const [saved, setSaved] = useState<Record<string, Status>>({});
  const save = useSave();
  const toast = useToast();

  async function add(t: Suggestion) {
    setSaving(refKey(t));
    const item = await save({ type: t.type, tmdbId: t.tmdbId }, `${t.title} added to your watchlist`);
    setSaving("");
    if (item) setSaved((all) => ({ ...all, [refKey(t)]: item.status }));
  }

  async function dismiss(t: Suggestion) {
    const index = titles.indexOf(t);
    const ref = { type: t.type, tmdbId: t.tmdbId };
    const putBack = () => setTitles((all) => (all.includes(t) ? all : all.toSpliced(index, 0, t)));
    setTitles((all) => all.filter((x) => x !== t));
    try {
      await api("/dismissed", "POST", ref);
      toast(`${t.title} will not be suggested again`, {
        label: "Undo",
        run: () => api("/dismissed", "DELETE", ref).then(putBack, (error) => toast(messageOf(error))),
      });
    } catch (error) {
      putBack();
      toast(messageOf(error));
    }
  }

  if (!titles.length) return <p className="text-muted">{empty}</p>;
  return (
    <ul className={GRID}>
      {titles.map((t) => {
        const status = saved[refKey(t)];
        return (
          <li key={refKey(t)} className="flex min-w-0 flex-col">
            <div className="relative">
              <Link href={titlePath(t)} prefetch={false} tabIndex={-1} aria-hidden className="block overflow-hidden rounded-xl hover:brightness-110">
                <Poster path={t.poster} title={t.title} />
              </Link>
              {!status && (
                <button
                  className="absolute right-1.5 bottom-1.5 flex size-11 items-center justify-center rounded-full bg-bg/85 hover:bg-raised"
                  aria-label={`Not interested in ${t.title}`}
                  title="Not interested"
                  onClick={() => dismiss(t)}
                >
                  <X size={20} aria-hidden />
                </button>
              )}
            </div>
            <Link href={titlePath(t)} prefetch={false} className="mt-2.5 line-clamp-2 leading-snug font-semibold hover:underline">
              {t.title}
            </Link>
            <p className="mt-0.5 text-sm text-muted">
              {TYPE_LABEL[t.type]}
              {t.year && `, ${t.year}`}
            </p>
            {t.because && <p className="mt-1 line-clamp-2 text-sm text-muted">Because you liked {t.because}</p>}
            <div className="mt-auto pt-3">
              {status ? (
                <p className="flex min-h-11 items-center gap-2 text-sm">
                  <StatusIcon status={status} />
                  {STATUS_LABEL[status]}
                </p>
              ) : (
                <button
                  className="button button-quiet w-full"
                  disabled={saving === refKey(t)}
                  aria-label={`Add ${t.title} to watchlist`}
                  onClick={() => add(t)}
                >
                  <Plus size={18} aria-hidden />
                  Add
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
