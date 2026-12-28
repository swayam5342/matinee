import { Play } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EntryPanel } from "@/components/entry-panel";
import { Episodes } from "@/components/episodes";
import { Avatar, Backdrop, Poster } from "@/components/poster";
import { WhereToWatch } from "@/components/where-to-watch";
import { listCollections } from "@/lib/collections";
import { findEntry, titleRef } from "@/lib/library";
import { getTitleOnce } from "@/lib/titles";
import { titlePath, TYPE_LABEL } from "@/lib/types";

type Props = { params: Promise<{ type: string; id: string }> };

async function load({ params }: Props) {
  const { type, id } = await params;
  const ref = titleRef.safeParse({ type, tmdbId: id });
  return (ref.success && (await getTitleOnce(ref.data.type, ref.data.tmdbId))) || notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const t = await load(props);
  return {
    title: t.year ? `${t.title} (${t.year})` : t.title,
    description: t.plot.slice(0, 160) || undefined,
    alternates: { canonical: titlePath(t) },
    openGraph: t.poster ? { images: [`https://image.tmdb.org/t/p/w500${t.poster}`] } : undefined,
  };
}

const duration = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`);

export default async function TitlePage(props: Props) {
  const title = await load(props);
  const [entry, collections] = await Promise.all([findEntry(title.id), listCollections()]);
  const facts = [
    TYPE_LABEL[title.type],
    title.year,
    title.runtime && duration(title.runtime) + (title.type === "series" ? " an episode" : ""),
    title.genres.join(", "),
    title.publicRating && `${title.publicRating} out of 10 on TMDB`,
  ].filter(Boolean);

  const seasons = title.seasons.filter((s) => s.episodes > 0).sort((a, b) => (a.number || 999) - (b.number || 999));

  return (
    <article className="relative isolate">
      <div className="absolute inset-x-0 top-0 -z-10 h-[34rem]">
        <Backdrop path={title.backdrop} />
      </div>
      <div className="page grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_23rem] xl:grid-rows-[auto_1fr]">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-5 pt-10 sm:flex-nowrap sm:pt-24">
          <div className="w-32 shrink-0 overflow-hidden rounded-2xl shadow-2xl sm:w-56">
            <Poster path={title.poster} title={title.title} size={500} />
          </div>
          <div className="min-w-0">
            <h1 className="text-4xl break-words sm:text-5xl">{title.title}</h1>
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-muted">
              {facts.map((f) => (
                <li key={String(f)}>{f}</li>
              ))}
            </ul>
            <p className="mt-5 max-w-prose leading-relaxed">{title.plot || "No plot summary yet."}</p>
            {title.trailer && (
              <a
                className="button button-quiet mt-5"
                href={`https://www.youtube.com/watch?v=${title.trailer}`}
                target="_blank"
                rel="noreferrer"
              >
                <Play size={18} aria-hidden />
                Trailer on YouTube
              </a>
            )}
          </div>
        </div>
        <div className="xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:pt-24">
          <EntryPanel
            key={entry?.id}
            title={title}
            initial={entry}
            collections={collections
              .filter((c) => c.titleIds.includes(title.id))
              .map(({ id, name }) => ({ id, name }))}
          />
        </div>
        <div className="grid min-w-0 content-start gap-10">
          <Suspense fallback={<p className="text-muted">Checking where to watch</p>}>
            <WhereToWatch title={title} />
          </Suspense>
          {seasons.length > 0 && (
            <Episodes
              key={entry?.id}
              title={{ type: title.type, tmdbId: title.tmdbId }}
              seasons={seasons}
              entryId={entry?.id ?? null}
              watched={entry?.episodes ?? []}
            />
          )}
          {title.cast.length > 0 && (
            <section aria-labelledby="cast">
              <h2 id="cast" className="section-title mb-3">
                Cast
              </h2>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
                {title.cast.map((c, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <Avatar path={c.photo} name={c.name} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{c.name}</span>
                      <span className="block truncate text-sm text-muted">{c.character}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </article>
  );
}
