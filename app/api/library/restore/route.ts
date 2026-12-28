import { body, route } from "@/lib/http";
import { restoreBody, restoreEntry } from "@/lib/library";

export const POST = route(async (req) => ({
  item: await restoreEntry(await body(req, restoreBody)),
}));
