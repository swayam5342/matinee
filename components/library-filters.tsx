"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { STATUS_LABEL, STATUSES } from "@/lib/types";

const TABS = [{ value: "", label: "All" }, ...STATUSES.map((s) => ({ value: s as string, label: STATUS_LABEL[s] }))];

const selects = (genres: string[]) => [
  { name: "type", label: "Type", options: [["", "Movies and series"], ["movie", "Movies"], ["series", "Series"]] },
  { name: "genre", label: "Genre", options: [["", "All genres"], ...genres.map((g) => [g, g])] },
  {
    name: "sort",
    label: "Sort by",
    options: [["", "Newest added"], ["title", "Title A to Z"], ["year", "Newest release"], ["rating", "Your rating"]],
  },
];

export function LibraryFilters({ params, genres }: { params: string; genres: string[] }) {
  const router = useRouter();
  const current = new URLSearchParams(params);
  const urlQ = current.get("q") ?? "";
  const [q, setQ] = useState(urlQ);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Follow the URL when Back or Forward changes it.
  const [lastQ, setLastQ] = useState(urlQ);
  if (lastQ !== urlQ) {
    setLastQ(urlQ);
    if (q.trim() !== urlQ) setQ(urlQ);
  }

  function apply(name: string, value: string, how: "push" | "replace") {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    router[how](next.size ? `/library?${next}` : "/library", { scroll: false });
  }

  return (
    <div className="mb-7 grid gap-4">
      <div role="group" aria-label="Status" className="-mx-4 flex gap-2 overflow-x-auto [scrollbar-width:none] px-4 py-1 md:mx-0 md:px-0">
        {TABS.map(({ value, label }) => (
          <button
            key={label}
            aria-pressed={(current.get("status") ?? "") === value}
            className="min-h-11 shrink-0 rounded-full bg-panel px-4 text-sm font-semibold text-muted hover:text-ink aria-pressed:bg-ink aria-pressed:text-bg"
            onClick={() => apply("status", value, "push")}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
        <input
          type="search"
          name="find"
          className="field"
          aria-label="Find in your library"
          placeholder="Find in library"
          maxLength={100}
          value={q}
          onChange={(e) => {
            const { value } = e.target;
            setQ(value);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => apply("q", value.trim(), "replace"), 300);
          }}
        />
        {selects(genres).map(({ name, label, options }) => (
          <select
            key={name}
            name={name}
            className="field"
            aria-label={label}
            value={current.get(name) ?? ""}
            onChange={(e) => apply(name, e.target.value, "push")}
          >
            {options.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        ))}
      </div>
    </div>
  );
}
