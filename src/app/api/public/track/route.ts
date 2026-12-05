import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGES = new Set(["public", "tv"]);
const SOURCES = new Set(["qr", "link", "social", "direct"]);
const DEVICES = new Set(["phone", "tablet", "desktop", "tv"]);

/** Măsurare trafic: răspunde mereu 204, ca o eroare aici să nu afecteze pagina publică. */
export async function POST(req: Request) {
  try {
    const b = (await req.json()) as Record<string, unknown>;
    const pick = (v: unknown, ok: Set<string>, d: string | null) => (typeof v === "string" && ok.has(v) ? v : d);
    const cid = String(b.c ?? "");
    const vid = String(b.v ?? "");
    if (UUID.test(cid) && /^[a-z0-9-]{8,40}$/i.test(vid)) {
      const clubs = Array.isArray(b.clubs) ? b.clubs.slice(0, 30).map((x) => String(x).slice(0, 120)) : [];
      await db().rpc("ss_track", {
        p_competition: cid,
        p_visitor: vid,
        p_page: pick(b.p, PAGES, "public"),
        p_source: pick(b.s, SOURCES, "direct"),
        p_device: pick(b.d, DEVICES, null),
        p_view: b.view ? 1 : 0,
        p_clubs: clubs,
        p_fav_entries: Math.max(0, Math.min(500, Number(b.fe) || 0)),
      });
    }
  } catch {}
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
