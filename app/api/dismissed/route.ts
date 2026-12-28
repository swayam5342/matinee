import { dismiss, undismiss } from "@/lib/discover";
import { body, route } from "@/lib/http";
import { titleRef } from "@/lib/library";

export const POST = route(async (req) => dismiss(await body(req, titleRef)));
export const DELETE = route(async (req) => undismiss(await body(req, titleRef)));
