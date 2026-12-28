import { STATUSES, type EntryFields, type Status, type TitleType } from "./types";

/** Rows sent per request. Small batches keep requests short and stay under TMDB's rate limit. */
export const BATCH = 10;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') cell += src[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else if (c !== "\r") cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((v) => v.trim()));
}

export const toCsv = (rows: (string | number | null)[][]) =>
  rows.map((r) => r.map((v) => (/[",\r\n]/.test(String(v ?? "")) ? `"${String(v).replaceAll('"', '""')}"` : (v ?? ""))).join(",")).join("\r\n");

export interface ImportRow extends EntryFields {
  name: string;
  year: string;
  imdbId: string | null;
  type: TitleType | null;
  tmdbId: number | null;
}

/**
 * Reads a Letterboxd or IMDb export, or a file exported from this app.
 * Returns null when the file has no recognisable title column.
 */
export function readImport(fileName: string, text: string): ImportRow[] | null {
  const [head, ...lines] = parseCsv(text);
  if (!head) return null;
  const column = new Map(head.map((h, i) => [h.trim().toLowerCase(), i]));
  if (!["name", "title", "const", "imdbid"].some((n) => column.has(n))) return null;
  const isImdb = column.has("const");
  // Letterboxd's watchlist and watched files have the same columns, so only the name tells them apart.
  // IMDb watchlists and lists have a Position column; ratings do not.
  const fallback: Status = /watchlist/i.test(fileName) || (isImdb && column.has("position")) ? "watchlist" : "watched";

  return lines.flatMap((line): ImportRow[] => {
    const get = (...names: string[]) => {
      for (const n of names) {
        const value = line[column.get(n) ?? -1]?.trim();
        if (value) return value;
      }
      return "";
    };
    const name = get("name", "title");
    const imdbId = get("const", "imdbid").match(/^tt\d{7,10}$/)?.[0] ?? null;
    if (!name && !imdbId) return [];
    const stars = Number(isImdb ? get("your rating") : get("rating")) / (isImdb ? 2 : 1);
    const rating = stars >= 0.5 && stars <= 5 ? Math.round(stars * 2) / 2 : null;
    const watchedDates = get("watched date", "watcheddate", "watcheddates").match(/\d{4}-\d{2}-\d{2}/g) ?? [];
    const own = STATUSES.find((s) => s === get("status").toLowerCase());
    const type = get("type").toLowerCase();
    return [
      {
        name: name || imdbId!,
        year: get("year").match(/^\d{4}/)?.[0] ?? "",
        imdbId,
        type: type === "movie" || type === "series" ? type : null,
        tmdbId: Number(get("tmdbid")) || null,
        // A rating or a watch date means it was seen, whichever file it came from.
        status: own ?? (rating || watchedDates.length ? "watched" : fallback),
        rating,
        watchedDates: [...new Set(watchedDates)].sort(),
        notes: get("review", "notes").slice(0, 5000),
      },
    ];
  });
}

/** Letterboxd spreads one film over several files, and lists it once per viewing in its diary. */
export function mergeRows(rows: ImportRow[]): ImportRow[] {
  const merged = new Map<string, ImportRow>();
  for (const row of rows) {
    const key = row.imdbId ?? `${row.type ?? ""}${row.tmdbId ?? ""}|${row.name.toLowerCase()}|${row.year}`;
    const seen = merged.get(key);
    merged.set(
      key,
      seen
        ? {
            ...seen,
            status: seen.status === "watchlist" ? row.status : seen.status,
            rating: seen.rating ?? row.rating,
            notes: seen.notes || row.notes,
            watchedDates: [...new Set([...seen.watchedDates, ...row.watchedDates])].sort(),
          }
        : row,
    );
  }
  return [...merged.values()];
}
