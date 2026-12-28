import { body, objectId, route } from "@/lib/http";
import { entryPatch, removeEntry, updateEntry } from "@/lib/library";

export const PATCH = route(async (req, { entryId }) => ({
  item: await updateEntry(objectId.parse(entryId), await body(req, entryPatch)),
}));

export const DELETE = route(async (_req, { entryId }) => ({
  removed: await removeEntry(objectId.parse(entryId)),
}));
