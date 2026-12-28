import { body, route } from "@/lib/http";
import { importBody, importRows } from "@/lib/transfer";

export const POST = route(async (req) => importRows(await body(req, importBody)));
