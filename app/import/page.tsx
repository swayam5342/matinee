import { Download } from "lucide-react";
import type { Metadata } from "next";
import { Importer } from "@/components/importer";

export const metadata: Metadata = { title: "Import and export" };

export default function ImportPage() {
  return (
    <div className="page">
      <div className="max-w-3xl">
      <h1 className="page-title">Import and export</h1>
      <section className="mt-8">
        <h2 className="section-title">Import</h2>
        <ul className="mt-3 mb-5 grid max-w-prose gap-2 text-muted">
          <li>
            <strong className="text-ink">Letterboxd:</strong> Settings, Data, Export your data. Unzip the file, then choose
            watched.csv, ratings.csv, diary.csv, reviews.csv and watchlist.csv together.
          </li>
          <li>
            <strong className="text-ink">IMDb:</strong> open Your ratings or Your watchlist and choose Export.
          </li>
        </ul>
        <Importer />
      </section>
      <section className="mt-12 border-t border-line pt-8">
        <h2 className="section-title">Export</h2>
        <p className="mt-3 mb-5 max-w-prose text-muted">
          Download your whole library as a CSV file that opens in any spreadsheet. Importing it here brings back titles,
          statuses, ratings, dates and notes, but not collections or episodes.
        </p>
        <a href="/api/export" download className="button button-quiet">
          <Download size={18} aria-hidden />
          Download CSV
        </a>
      </section>
      </div>
    </div>
  );
}
