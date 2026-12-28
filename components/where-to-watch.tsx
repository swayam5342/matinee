import Image from "next/image";
import { COUNTRY } from "@/lib/config";
import { fetchProviders, OFFERS, type Offer } from "@/lib/tmdb";
import type { TitleRef } from "@/lib/types";
import { tmdbImage } from "./poster";

export async function WhereToWatch({ title }: { title: TitleRef }) {
  const country = new Intl.DisplayNames("en", { type: "region" }).of(COUNTRY);
  const providers = await fetchProviders(title, COUNTRY).catch((error) => {
    console.error(error);
    return "failed" as const;
  });
  const groups =
    providers && providers !== "failed"
      ? (Object.keys(OFFERS) as Offer[]).flatMap((offer) => (providers[offer] ? [{ offer, services: providers[offer] }] : []))
      : [];
  return (
    <section aria-labelledby="where">
      <h2 id="where" className="section-title mb-3">
        Where to watch in {country}
      </h2>
      {providers === "failed" && <p className="text-muted">Could not check right now. Reload the page to try again.</p>}
      {providers !== "failed" && !groups.length && <p className="text-muted">No streaming, rental or purchase options are listed.</p>}
      <div className="flex flex-wrap gap-x-8 gap-y-5">
        {groups.map(({ offer, services }) => (
          <div key={offer}>
            <h3 className="mb-2 text-sm font-medium text-muted">{OFFERS[offer]}</h3>
            <ul className="flex flex-wrap gap-2">
              {services.map((s) => (
                <li key={s.provider_name}>
                  <Image
                    unoptimized
                    src={tmdbImage(s.logo_path, "w92")}
                    alt={s.provider_name}
                    title={s.provider_name}
                    width={48}
                    height={48}
                    className="size-12 rounded-xl bg-raised"
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {groups.length > 0 && providers !== "failed" && (
        <p className="mt-3 text-sm text-muted">
          {providers?.link && (
            <a className="link" href={providers.link} target="_blank" rel="noreferrer">
              Open the links
            </a>
          )}{" "}
          Data from JustWatch.
        </p>
      )}
    </section>
  );
}
