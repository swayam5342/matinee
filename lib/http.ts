import { NextResponse } from "next/server";
import { z, ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new HttpError(404, `${what} not found`);

export const objectId = z.string().regex(/^[0-9a-f]{24}$/);

type Params = Record<string, string>;

/** Runs a handler and turns whatever it throws into a JSON error. */
export function route(handler: (req: Request, params: Params) => Promise<unknown>) {
  return async (req: Request, ctx: { params: Promise<Params> }) => {
    try {
      // There is no login, so other websites open in the browser must not be able to change anything.
      const from = req.headers.get("sec-fetch-site");
      if (req.method !== "GET" && from && from !== "same-origin" && from !== "none")
        throw new HttpError(403, "Requests from other sites are not allowed");
      return NextResponse.json((await handler(req, await ctx.params)) ?? { ok: true });
    } catch (error) {
      if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
      if (error instanceof ZodError) return NextResponse.json({ error: z.prettifyError(error) }, { status: 400 });
      console.error(error);
      return NextResponse.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
    }
  };
}

export async function body<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => {
    throw new HttpError(400, "The request is not valid JSON");
  });
  return schema.parse(json);
}
