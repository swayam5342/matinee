import { deleteCollection, getCollection, updateBody, updateCollection } from "@/lib/collections";
import { body, notFound, objectId, route } from "@/lib/http";

export const GET = route(async (_req, { id }) => {
  const collection = await getCollection(id);
  if (!collection) throw notFound("Collection");
  return { collection };
});

export const PATCH = route(async (req, { id }) => ({
  collection: await updateCollection(objectId.parse(id), await body(req, updateBody)),
}));

export const DELETE = route((_req, { id }) => deleteCollection(objectId.parse(id)));
