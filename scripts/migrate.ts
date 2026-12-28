/**
 * Copies the old single-user library into this app.
 *
 *   OLD_MONGODB_URI="mongodb://..." npm run migrate             (shows what would happen)
 *   OLD_MONGODB_URI="mongodb://..." npm run migrate -- --apply  (writes it)
 *
 * The old database is only read. Running it again skips what is already there.
 */
import { parseArgs } from "node:util";
import mongoose from "mongoose";
import { Collection, connect, IGNORE_CASE, isDuplicate, LibraryEntry, Title, type TitleDoc } from "../lib/db";
import { getTitle } from "../lib/titles";
import { findByImdbId } from "../lib/tmdb";

/** TMDB lookups at the same time */
const WORKERS = 10;

interface OldMovie {
  _id: mongoose.Types.ObjectId;
  imdbID: string;
  title: string;
  watched?: boolean;
  createdAt?: Date;
}
interface OldCollection {
  name: string;
  movies: mongoose.Types.ObjectId[];
}

/** Titles fetched on an earlier run need no lookup. */
async function findTitleId(imdbId: string) {
  const known = await Title.findOne({ imdbId }).lean<TitleDoc>();
  if (known) return String(known._id);
  const [match] = await findByImdbId(imdbId);
  return match && (await getTitle(match))?.id;
}

async function main() {
  const { values } = parseArgs({ options: { apply: { type: "boolean", default: false } } });
  const oldUri = process.env.OLD_MONGODB_URI;
  if (!oldUri) throw new Error("Set OLD_MONGODB_URI");

  await connect();

  const old = await mongoose.createConnection(oldUri).asPromise();
  try {
    const movies = await old.db!.collection<OldMovie>("movies").find().sort({ createdAt: 1 }).toArray();
    const collections = await old.db!.collection<OldCollection>("collections").find().sort({ createdAt: 1 }).toArray();

    const newId = new Map<string, string>();
    const unmatched: string[] = [];
    const saved = new Set<string>();
    let done = 0;
    const move = async (movie: OldMovie) => {
      try {
        const titleId = await findTitleId(movie.imdbID);
        if (!titleId) {
          unmatched.push(`${movie.title} (${movie.imdbID}): not on TMDB`);
          return;
        }
        newId.set(String(movie._id), titleId);
        saved.add(titleId);
        if (values.apply) {
          const entry = {
            titleId,
            status: movie.watched ? ("watched" as const) : ("watchlist" as const),
            createdAt: movie.createdAt ?? new Date(),
          };
          if (!(await LibraryEntry.exists({ titleId })))
            await LibraryEntry.create(entry).catch((error) => {
              if (!isDuplicate(error)) throw error;
            });
        }
      } catch (error) {
        unmatched.push(`${movie.title} (${movie.imdbID}): ${(error as Error).message}`);
      } finally {
        if (++done % 200 === 0) console.log(`${done} of ${movies.length} checked`);
      }
    };
    const queue = movies.values();
    await Promise.all(
      Array.from({ length: WORKERS }, async () => {
        for (const movie of queue) await move(movie);
      }),
    );

    for (const { name, movies: ids } of collections) {
      const titleIds = ids.flatMap((id) => newId.get(String(id)) ?? []);
      console.log(`Collection "${name}": ${titleIds.length} of ${ids.length} titles`);
      if (values.apply) {
        await Collection.updateOne(
          { name },
          { $addToSet: { titleIds: { $each: titleIds } } },
          { upsert: true, collation: IGNORE_CASE },
        );
      }
    }

    console.log(`\nOld library: ${movies.length} titles. Matched: ${saved.size}. Not matched: ${unmatched.length}.`);
    for (const line of unmatched) console.log(`  ${line}`);
    if (values.apply) console.log(`Library now holds ${await LibraryEntry.countDocuments()} titles.`);
    else console.log("Nothing was saved to your library. Add --apply to do it.");
  } finally {
    await old.close();
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
