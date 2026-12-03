import "server-only";
import { db, fetchAll, HttpError, must } from "./db";
import { categoryKey, computeAll } from "../scoring";
import { ANNOUNCE_KIND } from "../announce";
import type {
  CategoryVisibility,
  Competition,
  CompetitionBundle,
  Criterion,
  DeskAlert,
  Entry,
  JudgeSeat,
  PlacementThreshold,
  Score,
  SpecialAward,
  TieBreak,
} from "../types";

export async function loadCompetition(id: string): Promise<Competition> {
  const c = must(await db().from("competitions").select("*").eq("id", id).maybeSingle(), "citire competiție");
  if (!c) throw new HttpError(404, "Competiția nu există.");
  return c as Competition;
}

export async function loadBundle(id: string): Promise<CompetitionBundle> {
  const by = [{ col: "competition_id", eq: id }];
  const [competition, criteria, thresholds, awards, seats, visibility, entries, scores, tieBreaks, alerts] =
    await Promise.all([
      loadCompetition(id),
      fetchAll<Criterion>("criteria", "*", by, "sort_order"),
      fetchAll<PlacementThreshold>("placement_thresholds", "*", by, "sort_order"),
      fetchAll<SpecialAward>("special_awards", "*", by, "sort_order"),
      fetchAll<JudgeSeat>("judge_seats", "*", by, "seat_number"),
      fetchAll<CategoryVisibility>("category_visibility", "*", by),
      fetchAll<Entry>("entries", "*", by, "run_order"),
      fetchAll<Score>("scores", "*", by),
      fetchAll<TieBreak>("tie_breaks", "*", by, "created_at"),
      fetchAll<DeskAlert>("desk_alerts", "*", [...by, { col: "resolved", eq: "false" }], "created_at"),
    ]);
  const isAnn = (a: DeskAlert) => a.kind === ANNOUNCE_KIND;
  return { competition, criteria, thresholds, awards, seats, visibility, entries, scores, tieBreaks, alerts: alerts.filter((a) => !isAnn(a)), announcements: alerts.filter(isAnn) };
}

export function visibilityOf(visibility: CategoryVisibility[], key: string) {
  return visibility.find((v) => categoryKey(v) === key)?.visibility ?? "live_only";
}

/** Recalculează punctajele finale și locurile; actualizează doar rândurile schimbate. */
export async function recompute(competitionId: string, bundle?: CompetitionBundle) {
  const b = bundle ?? (await loadBundle(competitionId));
  const out = computeAll(b.competition, b.criteria, b.thresholds, b.entries, b.scores, b.tieBreaks);
  const current = new Map(b.entries.map((e) => [e.id, e]));
  const changed = out.rows.filter((r) => {
    const e = current.get(r.id)!;
    const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
    return (
      num(e.final_score) !== r.final_score ||
      num(e.computed_place) !== r.computed_place ||
      (e.placement_label ?? null) !== r.placement_label
    );
  });
  for (let i = 0; i < changed.length; i += 500) {
    must(await db().rpc("ss_apply_results", { p_rows: changed.slice(i, i + 500) }), "salvare rezultate");
  }
  for (const r of changed) Object.assign(current.get(r.id)!, r);
  return { ...out, bundle: b };
}

export function randomCode(len = 6, alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789") {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (x) => alphabet[x % alphabet.length]).join("");
}

export const randomPin = () => randomCode(6, "0123456789");
export const randomToken = () => randomCode(40, "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789");
