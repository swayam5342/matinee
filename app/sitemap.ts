import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

/** Only the home page: everything else is a private library. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL }];
}
