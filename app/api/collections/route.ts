import { createBody, createCollection, listCollections } from "@/lib/collections";
import { body, route } from "@/lib/http";

export const GET = route(async () => ({ collections: await listCollections() }));

export const POST = route(async (req) => ({
  collection: await createCollection(await body(req, createBody)),
}));
