import { db, handle, HttpError, must } from "@/lib/server/db";
import { loadBundle, visibilityOf } from "@/lib/server/data";
import { cascadeOrder, categoryKey, computeAll, computeAward, revealedEntries } from "@/lib/scoring";
import type { Competition, Entry } from "@/lib/types";
import { parseAnnouncement } from "@/lib/announce";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/public/[slug]">) {
  const { slug } = await ctx.params;
  return handle(async () => {
    const row: { id: string } | null = must(await db().from("competitions").select("id").eq("slug", slug).maybeSingle(), "citire competiție");
    if (!row) throw new HttpError(404, "Competiția nu a fost găsită.");
    const b = await loadBundle(row.id);
    if (b.competition.status === "draft") throw new HttpError(404, "Competiția nu este publică încă.");
    const c = b.competition;
    const published = new Set(
      [...new Set(b.entries.map(categoryKey))].filter((k) => visibilityOf(b.visibility, k) === "published"),
    );
    const revealed = revealedEntries(b.visibility);
    const isPub = (e: Entry) => published.has(categoryKey(e)) || revealed.has(e.id);
    const seatNo = new Map(b.seats.map((s) => [s.id, s.seat_number]));
    const showScores = c.public_scores === true;
    const pubEntryIds = new Set(showScores ? b.entries.filter(isPub).map((e) => e.id) : []);
    const all = computeAll(c, b.criteria, b.thresholds, b.entries, b.scores, b.tieBreaks);
    const cascade = cascadeOrder(c, b.criteria);
    const awards = b.awards
      .filter((a) => a.is_published)
      .map((a) => ({
        ...a,
        prize_label: null,
        winners: computeAward(a, b.entries, all.results, cascade, b.tieBreaks).winners,
      }));
    const competition: Partial<Competition> = {
      id: c.id,
      name: c.name,
      slug: c.slug,
      event_date: c.event_date,
      location: c.location,
      logo_url: c.logo_url,
      accent_color: c.accent_color,
      num_judges: c.num_judges,
      scoring_formula: c.scoring_formula,
      placement_mode: c.placement_mode,
      active_entry_id: c.active_entry_id,
      status: c.status,
      public_scores: showScores,
      screen_qr: c.screen_qr === true,
    };
    return {
      competition,
      criteria: b.criteria,
      thresholds: b.thresholds,
      visibility: b.visibility,
      seats: b.seats
        .filter((s) => s.status === "approved")
        .map((s) => ({
          id: s.id,
          seat_number: s.seat_number,
          judge_name: s.judge_name,
          judge_title: s.judge_title,
          signature_svg: s.signature_svg,
        })),
      entries: b.entries.map((e) =>
        !isPub(e)
          ? { ...e, final_score: null, computed_place: null, placement_label: null }
          : showScores
            ? e
            : { ...e, final_score: null },
      ),
      scores: b.scores
        .filter((s) => pubEntryIds.has(s.entry_id))
        .map((s) => ({
          entry_id: s.entry_id,
          seat_number: seatNo.get(s.seat_id) ?? 0,
          seat_id: s.seat_id,
          criteria_scores: s.criteria_scores,
          penalties: s.penalties,
          total_score: s.total_score,
        })),
      awards,
      announcements: b.announcements.slice(-3).map(parseAnnouncement),
    };
  });
}
