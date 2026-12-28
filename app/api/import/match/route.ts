import { body, route } from "@/lib/http";
import { matchBody, matchRows } from "@/lib/transfer";

export const POST = route(async (req) => ({ matches: await matchRows(await body(req, matchBody)) }));
