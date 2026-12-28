import type { Metadata } from "next";
import { Avatar } from "@/components/poster";
import { StatusIcon } from "@/components/status";
import { loadStats, type Bar } from "@/lib/stats";
import { localToday, STATUS_LABEL, STATUSES } from "@/lib/types";

export const metadata: Metadata = { title: "Stats" };
export const dynamic = "force-dynamic";

const monthName = (label: string, month: "short" | "long") =>
  new Date(`${label}-15T12:00Z`).toLocaleDateString("en", { month, ...(month === "long" && { year: "numeric" }) });

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl bg-panel p-5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-4xl font-bold tracking-tight">{value}</dd>
      {note && <dd className="mt-1 text-sm text-muted">{note}</dd>}
    </div>
  );
}

function Bars({ title, bars }: { title: string; bars: Bar[] }) {
  const max = Math.max(...bars.map((b) => b.value), 1);
  return (
    <section className="rounded-2xl bg-panel p-5">
      <h2 className="section-title mb-4">{title}</h2>
      <ul className="grid gap-2">
        {bars.map((b) => (
          <li key={b.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-3 text-sm">
            <span className="truncate text-muted" title={b.label}>
              {b.label}
            </span>
            <span className="flex items-center gap-2">
              <span aria-hidden className="h-4 min-w-1 rounded-r-[4px] bg-watching" style={{ width: `${(b.value / max) * 88}%` }} />
              <span className="tabular-nums">{b.value}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Months({ bars }: { bars: Bar[] }) {
  const max = Math.max(...bars.map((b) => b.value), 1);
  return (
    <section className="rounded-2xl bg-panel p-5">
      <h2 className="section-title mb-4">Watched in the last 12 months</h2>
      <ol className="grid h-52 grid-cols-12 gap-1 sm:gap-2">
        {bars.map((b) => (
          <li key={b.label} className="flex flex-col items-center justify-end gap-1.5 text-xs" title={`${monthName(b.label, "long")}: ${b.value}`}>
            {b.value > 0 && (
              <span aria-hidden className="tabular-nums">
                {b.value}
              </span>
            )}
            <span aria-hidden className="w-full max-w-6 rounded-t-[4px] bg-watching" style={{ height: `${(b.value / max) * 75}%` }} />
            <span aria-hidden className="w-full border-t border-line pt-1.5 text-center text-muted">
              {monthName(b.label, "short")}
            </span>
            <span className="sr-only">
              {monthName(b.label, "long")}: {b.value}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default async function StatsPage() {
  const s = await loadStats(localToday());
  if (!s.total) {
    return (
      <div className="page">
        <h1 className="page-title mb-4">Stats</h1>
        <p>Nothing to count yet. Add some titles and your numbers appear here.</p>
      </div>
    );
  }
  return (
    <div className="page">
      <h1 className="page-title mb-5">Stats</h1>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Tile label="Titles in your library" value={s.total.toLocaleString("en")} />
        <Tile label="Hours watched" value={`About ${s.hours.toLocaleString("en")}`} />
        <Tile
          label="Your average rating"
          value={s.averageRating ? `${s.averageRating} of 5` : "None yet"}
          note={s.rated ? `From ${s.rated} rated` : undefined}
        />
      </dl>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl bg-panel p-5 sm:grid-cols-4">
        {STATUSES.map((status) => (
          <div key={status} className="flex items-center gap-3">
            <StatusIcon status={status} size={20} />
            <div className="flex flex-col-reverse">
              <dt className="text-sm text-muted">{STATUS_LABEL[status]}</dt>
              <dd className="text-xl font-bold tabular-nums">{s.byStatus[status]}</dd>
            </div>
          </div>
        ))}
      </dl>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <div className="xl:col-span-2">
          <Months bars={s.months} />
        </div>
        <Bars title="Top genres in your library" bars={s.genres} />
        <Bars title="Titles by decade of release" bars={s.decades} />
        {s.actors.length > 0 && (
          <section className="rounded-2xl bg-panel p-5 xl:col-span-2">
            <h2 className="section-title mb-4">Actors you have watched most</h2>
            <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {s.actors.map((a) => (
                <li key={a.name} className="flex items-center gap-3">
                  <Avatar path={a.photo} name={a.name} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{a.name}</span>
                    <span className="block text-sm text-muted">{a.titles === 1 ? "1 title" : `${a.titles} titles`}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
