"use client";

import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { api, messageOf } from "@/lib/client";
import { episodeKey } from "@/lib/episodes";
import { localToday, type Episode, type Season, type TitleRef } from "@/lib/types";
import { useToast } from "./toast";
import { useEpisodes } from "./use-episodes";
import { useSave } from "./use-save";

const showDate = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { dateStyle: "medium" });

export function Episodes({
  title,
  seasons,
  entryId,
  watched: initial,
}: {
  title: TitleRef;
  seasons: Season[];
  entryId: string | null;
  watched: string[];
}) {
  const [watched, setWatched] = useState(() => new Set(initial));
  const [lists, setLists] = useState<Record<number, Episode[] | string>>({});
  const entry = useRef(entryId);
  const queue = useRef(Promise.resolve());
  const saveEpisodes = useEpisodes();
  const save = useSave();
  const toast = useToast();

  async function load(season: number) {
    if (Array.isArray(lists[season])) return;
    let list: Episode[] | string;
    try {
      list = (await api<{ episodes: Episode[] }>(`/series/${title.tmdbId}/seasons/${season}`)).episodes;
    } catch (error) {
      list = messageOf(error);
    }
    setLists((all) => ({ ...all, [season]: list }));
  }

  const mark = (keys: string[], on: boolean) =>
    setWatched((all) => {
      const next = new Set(all);
      for (const k of keys) {
        if (on) next.add(k);
        else next.delete(k);
      }
      return next;
    });

  /** Without an episode, changes the whole season; the server knows which episodes have aired. */
  function change(season: number, on: boolean, episode?: number) {
    const keys = episode === undefined ? [] : [episodeKey(season, episode)];
    mark(keys, on);
    queue.current = queue.current.then(async () => {
      try {
        entry.current ??= (await save({ ...title, status: "watching" }, "Added to your library"))?.id ?? null;
        if (!entry.current) return mark(keys, !on);
        const item = await saveEpisodes(entry.current, {
          season,
          episodes: episode === undefined ? undefined : [episode],
          watched: on,
        });
        if (episode === undefined) setWatched(new Set(item.episodes));
      } catch (error) {
        mark(keys, !on);
        toast(messageOf(error));
      }
    });
  }

  const today = localToday();
  return (
    <section aria-labelledby="episodes">
      <h2 id="episodes" className="section-title mb-3">
        Episodes
      </h2>
      <div className="grid gap-2">
        {seasons.map((s) => {
          const done = [...watched].filter((k) => k.startsWith(`${s.number}x`)).length;
          const list = lists[s.number];
          return (
            <details key={s.number} className="group rounded-2xl bg-panel" onToggle={(e) => e.currentTarget.open && load(s.number)}>
              <summary className="flex min-h-14 list-none items-center gap-4 rounded-2xl px-4 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 truncate font-semibold">{s.name || `Season ${s.number}`}</span>
                <span className="text-sm text-muted">
                  {done} of {s.episodes}
                </span>
                <span aria-hidden className="h-1.5 w-16 overflow-hidden rounded-full bg-raised sm:w-28">
                  <span className="block h-full bg-watched" style={{ width: `${s.episodes ? Math.min(100, (done / s.episodes) * 100) : 0}%` }} />
                </span>
                <ChevronDown size={20} aria-hidden className="text-muted group-open:rotate-180" />
              </summary>
              <div className="px-4 pb-4">
                {!list && <p className="py-3 text-muted">Loading episodes</p>}
                {typeof list === "string" && (
                  <p className="py-3">
                    {list}{" "}
                    <button className="link min-h-11" onClick={() => load(s.number)}>
                      Try again
                    </button>
                  </p>
                )}
                {Array.isArray(list) && (
                  <>
                    <button
                      className="button button-quiet mb-2"
                      onClick={() => change(s.number, done < s.episodes)}
                    >
                      {done < s.episodes ? "Mark season as watched" : "Clear season"}
                    </button>
                    <ul>
                      {list.map((e) => {
                        const aired = Boolean(e.airDate && e.airDate <= today);
                        return (
                          <li key={e.number}>
                            <label className="flex min-h-12 items-center gap-3 border-t border-line has-enabled:cursor-pointer has-disabled:text-muted">
                              <input
                                type="checkbox"
                                className="size-5 shrink-0 accent-watched"
                                disabled={!aired}
                                checked={watched.has(episodeKey(s.number, e.number))}
                                onChange={(ev) => change(s.number, ev.target.checked, e.number)}
                              />
                              <span className="w-6 shrink-0 text-right text-sm text-muted tabular-nums">{e.number}</span>
                              <span className="min-w-0 flex-1">{e.name}</span>
                              {e.airDate && <span className="shrink-0 text-sm text-muted">{showDate(e.airDate)}</span>}
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
}
