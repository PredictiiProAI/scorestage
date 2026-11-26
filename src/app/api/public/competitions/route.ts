import { db, handle, must } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => {
    const rows = must(
      await db()
        .from("competitions")
        .select("id, name, slug, event_date, location, logo_url, accent_color, status")
        .neq("status", "draft")
        .order("event_date", { ascending: false, nullsFirst: false })
        .limit(100),
      "listare competiții",
    );
    return { competitions: rows };
  });
}
