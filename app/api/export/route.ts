import { SITE_NAME } from "@/lib/config";
import { exportCsv } from "@/lib/transfer";
import { localToday } from "@/lib/types";

export const dynamic = "force-dynamic";

export const GET = async () =>
  new Response(await exportCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${SITE_NAME.toLowerCase()}-${localToday()}.csv"`,
    },
  });
