"use client";

import { Bookmark, Check, CircleSlash, Play, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { STATUS_LABEL, STATUSES, type Status } from "@/lib/types";

const STYLE: Record<Status, { icon: LucideIcon; text: string }> = {
  watchlist: { icon: Bookmark, text: "text-watchlist" },
  watching: { icon: Play, text: "text-watching" },
  watched: { icon: Check, text: "text-watched" },
  dropped: { icon: CircleSlash, text: "text-dropped" },
};

export function StatusIcon({ status, size = 18 }: { status: Status; size?: number }) {
  const { icon: Icon, text } = STYLE[status];
  return <Icon size={size} strokeWidth={2.5} className={text} aria-hidden />;
}

/** Four radio buttons drawn as one control. */
export function StatusPicker({ status, onChange }: { status: Status; onChange: (status: Status) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="sr-only">Status</legend>
      <div className="grid grid-cols-4 gap-1 rounded-[14px] bg-bg p-1">
        {STATUSES.map((s) => (
          <label
            key={s}
            className="flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] text-xs font-medium text-muted hover:text-ink has-checked:bg-raised has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-ink"
          >
            <input type="radio" className="sr-only" name={name} checked={s === status} onChange={() => onChange(s)} />
            <StatusIcon status={s} />
            {STATUS_LABEL[s]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
