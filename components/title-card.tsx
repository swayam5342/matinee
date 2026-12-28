"use client";

import { Ellipsis, FolderPlus, Star, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { STATUS_LABEL, titlePath, type LibraryItem, type Status } from "@/lib/types";
import { CollectionDialog } from "./collection-dialog";
import { Modal } from "./modal";
import { Poster } from "./poster";
import { StatusIcon, StatusPicker } from "./status";

export const GRID = "grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-7 sm:grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] sm:gap-x-5";

export interface CardAction {
  label: string;
  icon: LucideIcon;
  run: () => void;
  disabled?: boolean;
}

export function TitleCard({
  item,
  onStatus,
  actions,
}: {
  item: LibraryItem;
  onStatus: (status: Status) => void;
  actions: CardAction[];
}) {
  const [open, setOpen] = useState<"menu" | "collections" | null>(null);
  const { title } = item;
  const close = () => setOpen(null);
  return (
    <li className="min-w-0">
      <div className="relative">
        <Link href={titlePath(title)} tabIndex={-1} aria-hidden className="block overflow-hidden rounded-xl hover:brightness-110">
          <Poster path={title.poster} title={title.title} />
        </Link>
        <button
          className="absolute right-1.5 bottom-1.5 flex size-11 items-center justify-center rounded-full bg-bg/85 hover:bg-raised"
          aria-label={`Actions for ${title.title}`}
          onClick={() => setOpen("menu")}
        >
          <Ellipsis size={20} aria-hidden />
        </button>
      </div>
      <Link href={titlePath(title)} className="mt-2.5 line-clamp-2 leading-snug font-semibold hover:underline">
        {title.title}
      </Link>
      <p className="mt-0.5 flex items-center gap-3 text-sm text-muted">
        <span className="flex items-center gap-1.5" title={STATUS_LABEL[item.status]}>
          <StatusIcon status={item.status} size={15} />
          <span className="sr-only">{STATUS_LABEL[item.status]}</span>
          {title.year}
        </span>
        {item.rating && (
          <span className="flex items-center gap-1">
            <Star size={14} aria-hidden className="fill-gold text-gold" />
            <span className="sr-only">You rated it</span>
            {item.rating}
          </span>
        )}
      </p>
      {open === "menu" && (
        <Modal title={title.title} onClose={close}>
          <StatusPicker
            status={item.status}
            onChange={(s) => {
              close();
              onStatus(s);
            }}
          />
          <div className="mt-3 grid">
            <button className="menu-row" onClick={() => setOpen("collections")}>
              <FolderPlus size={20} aria-hidden />
              Add to a collection
            </button>
            {actions.map(({ label, icon: Icon, run, disabled }) => (
              <button
                key={label}
                className="menu-row"
                disabled={disabled}
                onClick={() => {
                  close();
                  run();
                }}
              >
                <Icon size={20} aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </Modal>
      )}
      {open === "collections" && <CollectionDialog title={title} onClose={close} />}
    </li>
  );
}
