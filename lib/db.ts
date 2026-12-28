import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import { STATUSES, TITLE_TYPES } from "./types";

const titleSchema = new Schema({
  tmdbId: { type: Number, required: true },
  imdbId: { type: String, default: null },
  type: { type: String, enum: TITLE_TYPES, required: true },
  title: { type: String, required: true },
  year: { type: String, default: "" },
  genres: { type: [String], default: [] },
  poster: { type: String, default: null },
  plot: { type: String, default: "" },
  runtime: { type: Number, default: null },
  publicRating: { type: Number, default: null },
  backdrop: { type: String, default: null },
  cast: { type: [{ _id: false, name: String, character: String, photo: String }], default: [] },
  seasons: { type: [{ _id: false, number: Number, name: String, episodes: Number }], default: [] },
  lastAired: { type: { _id: false, season: Number, episode: Number, airDate: String }, default: null },
  nextAir: { type: { _id: false, season: Number, episode: Number, airDate: String }, default: null },
  trailer: { type: String, default: null },
  refreshedAt: { type: Date, required: true },
});
titleSchema.index({ type: 1, tmdbId: 1 }, { unique: true });

const entrySchema = new Schema(
  {
    titleId: { type: Schema.Types.ObjectId, required: true },
    status: { type: String, enum: STATUSES, default: "watchlist" },
    rating: { type: Number, default: null },
    notes: { type: String, default: "" },
    watchedDates: { type: [String], default: [] },
    episodes: { type: [String], default: [] },
  },
  { timestamps: true },
);
entrySchema.index({ titleId: 1 }, { unique: true });

const collectionSchema = new Schema(
  {
    name: { type: String, required: true },
    titleIds: { type: [Schema.Types.ObjectId], default: [] },
  },
  { timestamps: true },
);
export const IGNORE_CASE = { locale: "en", strength: 2 };
collectionSchema.index({ name: 1 }, { unique: true, collation: IGNORE_CASE });

/** Suggestions the user never wants to see again. */
const dismissedSchema = new Schema({
  type: { type: String, enum: TITLE_TYPES, required: true },
  tmdbId: { type: Number, required: true },
});
dismissedSchema.index({ type: 1, tmdbId: 1 }, { unique: true });

export type TitleDoc = InferSchemaType<typeof titleSchema> & { _id: mongoose.Types.ObjectId };
export type EntryDoc = InferSchemaType<typeof entrySchema> & { _id: mongoose.Types.ObjectId };
export type DismissedDoc = InferSchemaType<typeof dismissedSchema>;
export type CollectionDoc = InferSchemaType<typeof collectionSchema> & { _id: mongoose.Types.ObjectId };

// Models survive hot reloads in development, so reuse them.
const model = <T>(name: string, schema: Schema): Model<T> =>
  (mongoose.models[name] as Model<T>) ?? mongoose.model<T>(name, schema as Schema<T>);

export const Title = model<TitleDoc>("Title", titleSchema);
export const LibraryEntry = model<EntryDoc>("LibraryEntry", entrySchema);
export const Collection = model<CollectionDoc>("Collection", collectionSchema);
export const Dismissed = model<DismissedDoc>("Dismissed", dismissedSchema);

const cache = globalThis as unknown as { dbReady?: Promise<void> };

/** Connects once, and waits for the unique indexes that duplicate checks rely on. */
export function connect() {
  cache.dbReady ??= open().catch((error) => {
    cache.dbReady = undefined;
    throw error;
  });
  return cache.dbReady;
}

async function open() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Title.init(), LibraryEntry.init(), Collection.init(), Dismissed.init()]);
}

export const isDuplicate = (error: unknown) => (error as { code?: number })?.code === 11000;
