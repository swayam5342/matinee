import { body, route } from "@/lib/http";
import { listLibrary, listQuery, saveBody, saveToLibrary } from "@/lib/library";

export const GET = route((req) =>
  listLibrary(listQuery.parse(Object.fromEntries(new URL(req.url).searchParams))),
);

export const POST = route(async (req) => ({ item: await saveToLibrary(await body(req, saveBody)) }));
