"use client";

import { FileUp } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, messageOf } from "@/lib/client";
import { BATCH, mergeRows, readImport, type ImportRow } from "@/lib/csv";
import { STATUS_LABEL, TYPE_LABEL, type SearchResult } from "@/lib/types";
import { Poster } from "./poster";

interface Matched {
  row: ImportRow;
  match: SearchResult | null;
}
interface Totals {
  added: number;
  updated: number;
  unchanged: number;
}

const count = (n: number, one = "title") => `${n.toLocaleString("en")} ${n === 1 ? one : `${one}s`}`;

export function Importer() {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [matched, setMatched] = useState<Matched[]>([]);
  const [saved, setSaved] = useState(0);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [step, setStep] = useState<"choose" | "matching" | "review" | "saving" | "done">("choose");
  const [error, setError] = useState("");

  async function choose(files: FileList) {
    setError("");
    const all: ImportRow[] = [];
    for (const file of files) {
      const found = readImport(file.name, await file.text());
      if (!found) {
        setError(`${file.name} has no title column, so it is not a Letterboxd or IMDb export. Choose the .csv files from the export.`);
        return;
      }
      all.push(...found);
    }
    const merged = mergeRows(all);
    if (!merged.length) {
      setError("There are no titles in the chosen files.");
      return;
    }
    setRows(merged);
    await match(merged, []);
  }

  /** Carries on from what is already done, so a dropped connection costs one batch. */
  async function match(all: ImportRow[], done: Matched[]) {
    setStep("matching");
    setError("");
    let results = done;
    setMatched(results);
    try {
      while (results.length < all.length) {
        const batch = all.slice(results.length, results.length + BATCH);
        const { matches } = await api<{ matches: (SearchResult | null)[] }>("/import/match", "POST", {
          rows: batch.map(({ name, year, imdbId, type, tmdbId }) => ({ name: name.slice(0, 500), year, imdbId, type, tmdbId })),
        });
        results = [...results, ...batch.map((row, i) => ({ row, match: matches[i] }))];
        setMatched(results);
      }
      setStep("review");
    } catch (e) {
      setError(messageOf(e));
    }
  }

  const ready = matched.flatMap(({ row, match }) => (match ? [{ row, match }] : []));
  const missing = matched.filter((m) => !m.match);

  async function save(from: number, before: Totals) {
    setStep("saving");
    setError("");
    let at = from;
    let sum = before;
    try {
      while (at < ready.length) {
        const batch = ready.slice(at, at + BATCH);
        const r = await api<Totals>("/import", "POST", {
          rows: batch.map(({ row: { status, rating, notes, watchedDates }, match: { type, tmdbId } }) => ({
            type,
            tmdbId,
            status,
            rating,
            notes,
            watchedDates,
          })),
        });
        at += batch.length;
        sum = { added: sum.added + r.added, updated: sum.updated + r.updated, unchanged: sum.unchanged + r.unchanged };
        setSaved(at);
        setTotals(sum);
      }
      setStep("done");
    } catch (e) {
      setError(messageOf(e));
    }
  }

  const restart = () => {
    setRows([]);
    setMatched([]);
    setSaved(0);
    setTotals(null);
    setError("");
    setStep("choose");
  };

  const working = step === "matching" || step === "saving";
  const [now, total] = step === "matching" ? [matched.length, rows.length] : [saved, ready.length];

  return (
    <div>
      {step === "choose" && (
        <label className="flex min-h-36 cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-edge bg-panel p-6 text-center font-semibold hover:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-ink">
          <FileUp size={26} aria-hidden />
          Choose CSV files
          <input
            type="file"
            accept=".csv,text/csv"
            multiple
            className="sr-only"
            onChange={(e) => {
              const { files } = e.target;
              if (files?.length) choose(files).finally(() => (e.target.value = ""));
            }}
          />
        </label>
      )}
      {working && (
        <div className="rounded-2xl bg-panel p-5">
          <p className="mb-3">
            {step === "matching" ? "Finding your titles" : "Saving"}: {now} of {total}
          </p>
          <progress className="h-2 w-full accent-ink" value={now} max={total} aria-label="Progress" />
        </div>
      )}
      <p role="alert" className="mt-4 text-gold empty:hidden">
        {error}
      </p>
      {working && error && (
        <button className="button mt-3" onClick={() => (step === "matching" ? match(rows, matched) : save(saved, totals ?? NONE))}>
          Try again
        </button>
      )}
      {step === "review" && (
        <Review
          ready={ready}
          missing={missing}
          onFix={(row, match) => setMatched((all) => all.map((m) => (m.row === row ? { row, match } : m)))}
          onSave={() => save(0, NONE)}
          onCancel={restart}
        />
      )}
      {step === "done" && totals && (
        <div role="status" className="rounded-2xl bg-panel p-5">
          <p className="text-lg font-semibold">Import finished</p>
          <p className="mt-1 text-muted">
            {count(totals.added)} added, {totals.updated} updated, {totals.unchanged} already complete
            {missing.length > 0 && `, ${missing.length} skipped because they were not found`}.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/library" className="button">
              Go to your library
            </Link>
            <button className="button button-quiet" onClick={restart}>
              Import more
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const NONE: Totals = { added: 0, updated: 0, unchanged: 0 };

function Review({
  ready,
  missing,
  onFix,
  onSave,
  onCancel,
}: {
  ready: { row: ImportRow; match: SearchResult }[];
  missing: Matched[];
  onFix: (row: ImportRow, match: SearchResult) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const groups = [
    { label: "New", note: "", items: ready.filter((r) => !r.match.status) },
    {
      label: "Already in your library",
      note: "Your ratings and notes stay as they are. Only missing details are filled in.",
      items: ready.filter((r) => r.match.status),
    },
  ];
  return (
    <div className="grid gap-4">
      {missing.length > 0 && (
        <section className="rounded-2xl bg-panel p-5">
          <h3 className="text-lg">Not found: {missing.length}</h3>
          <p className="mb-2 text-sm text-muted">Search for the right title, or leave them and they are skipped.</p>
          <ul className="max-h-96 overflow-y-auto">
            {missing.map(({ row }, i) => (
              <Fix key={`${row.name}${row.year}${i}`} row={row} onFix={(match) => onFix(row, match)} />
            ))}
          </ul>
        </section>
      )}
      {groups.map(
        ({ label, note, items }) =>
          items.length > 0 && (
            <details key={label} className="rounded-2xl bg-panel p-5">
              <summary className="text-lg font-bold">
                {label}: {items.length}
              </summary>
              {note && <p className="mt-1 text-sm text-muted">{note}</p>}
              <ul className="mt-3 max-h-96 overflow-y-auto">
                {items.map(({ row, match }, i) => (
                  <li key={i} className="flex min-h-11 items-center justify-between gap-4 border-t border-line text-sm">
                    <span className="min-w-0 truncate">
                      {match.title} {match.year && `(${match.year})`}
                    </span>
                    <span className="shrink-0 text-muted">
                      {STATUS_LABEL[row.status]}
                      {row.rating && `, ${row.rating} of 5`}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ),
      )}
      <div className="flex flex-wrap gap-3">
        <button className="button" disabled={!ready.length} onClick={onSave}>
          Import {count(ready.length)}
        </button>
        <button className="button button-quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function Fix({ row, onFix }: { row: ImportRow; onFix: (match: SearchResult) => void }) {
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [error, setError] = useState("");

  async function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    try {
      const q = String(new FormData(e.currentTarget).get("q"));
      setResults((await api<{ results: SearchResult[] }>(`/search?q=${encodeURIComponent(q)}`)).results);
    } catch (err) {
      setError(messageOf(err));
    }
  }

  return (
    <li className="border-t border-line py-3">
      <p className="mb-2 font-semibold">
        {row.name} {row.year && `(${row.year})`}
      </p>
      <form onSubmit={search} className="flex max-w-md gap-2">
        <input name="q" required maxLength={200} defaultValue={row.name} className="field" aria-label={`Search for ${row.name}`} />
        <button className="button button-quiet shrink-0">Search</button>
      </form>
      <p role="alert" className="mt-2 text-gold empty:hidden">
        {error}
      </p>
      {results?.length === 0 && <p className="mt-2 text-muted">Nothing found. Try another spelling or an IMDb link.</p>}
      <ul className="mt-1">
        {results?.map((r) => (
          <li key={`${r.type}/${r.tmdbId}`}>
            <button className="menu-row py-1.5" onClick={() => onFix(r)}>
              <span className="w-8 shrink-0 overflow-hidden rounded">
                <Poster path={r.poster} title={r.title} size={92} />
              </span>
              {r.title}
              <span className="text-sm text-muted">
                {TYPE_LABEL[r.type]}
                {r.year && `, ${r.year}`}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </li>
  );
}
