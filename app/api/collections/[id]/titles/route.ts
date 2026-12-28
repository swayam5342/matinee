import { z } from "zod";
import { addToCollection, removeFromCollection } from "@/lib/collections";
import { body, objectId, route } from "@/lib/http";

export const POST = route(async (req, { id }) => {
  const { titleId } = await body(req, z.object({ titleId: objectId }));
  await addToCollection(objectId.parse(id), titleId);
});

export const DELETE = route(async (req, { id }) => {
  const titleId = objectId.parse(new URL(req.url).searchParams.get("titleId"));
  await removeFromCollection(objectId.parse(id), titleId);
});
