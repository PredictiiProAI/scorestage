import "server-only";
import { GUIDE_TEXT } from "../guide-text.generated";
import { COMPETITION_STATUS_LABEL, ENTRY_STATUS_LABEL, FORMULA_LABEL, PLACEMENT_LABEL, SEAT_STATUS_LABEL, VISIBILITY_LABEL } from "../labels";
import { categoryKey, categoryLabel, computeAll, computeAward } from "../scoring";
import type { CompetitionBundle, Entry, JudgeSeat } from "../types";
import { visibilityOf } from "./data";

export type AssistantRole = "super" | "organizer" | "judge";

const n = (v: number | null | undefined) => (v === null || v === undefined ? "—" : String(Math.round(v * 1000) / 1000));

function entryLine(e: Entry) {
  return [
    `#${e.start_number ?? "—"}`,
    `ordine ${e.run_order}`,
    e.entry_name,
    e.participants?.length ? `participanți: ${e.participants.join(", ")}` : "",
    e.club_name ? `club: ${e.club_name}` : "",
    e.coach_name ? `antrenor: ${e.coach_name}` : "",
    `categorie: ${categoryLabel(categoryKey(e))}`,
    `status: ${ENTRY_STATUS_LABEL[e.status] ?? e.status}${e.is_locked ? " (notare închisă)" : ""}`,
  ]
    .filter(Boolean)
    .join(" | ");
}

export function guideFor(role: AssistantRole) {
  const parts = role === "judge" ? [GUIDE_TEXT.juriu, GUIDE_TEXT.departajare] : [GUIDE_TEXT.admin, GUIDE_TEXT.masa, GUIDE_TEXT.juriu, GUIDE_TEXT.departajare, GUIDE_TEXT.public];
  return parts.join("\n\n");
}

export function competitionContext(b: CompetitionBundle, role: AssistantRole, seat?: JudgeSeat) {
  const c = b.competition;
  const staff = role !== "judge";
  const crit = new Map(b.criteria.map((x) => [x.id, x.name]));
  const byId = new Map(b.entries.map((e) => [e.id, e]));
  const name = (id: string | null | undefined) => (id && byId.get(id) ? `${byId.get(id)!.entry_name} (#${byId.get(id)!.start_number ?? "—"})` : "—");
  const computed = computeAll(c, b.criteria, b.thresholds, b.entries, b.scores, b.tieBreaks);
  const L: string[] = [];

  L.push("## Setări competiție");
  L.push(`Nume: ${c.name} | data: ${c.event_date ?? "—"} | locație: ${c.location ?? "—"} | status: ${COMPETITION_STATUS_LABEL[c.status]}`);
  L.push(`Formula: ${FORMULA_LABEL[c.scoring_formula]} | mod clasare: ${PLACEMENT_LABEL[c.placement_mode]} | număr jurați: ${c.num_judges} | prag alertă dispersie: ${c.anomaly_spread_threshold}`);
  if (staff) L.push(`Adresă publică: /e/${c.slug} | cod juriu: ${c.judge_join_code}`);
  L.push(`Ordine departajare pe criterii: ${computed.cascade.map((id) => crit.get(id)).filter(Boolean).join(" → ") || "nesetată (la egalitate perfectă se trece direct la votul juriului)"}`);

  L.push("\n## Criterii");
  for (const x of b.criteria) {
    L.push(
      `- ${x.name}${x.short_name ? ` (${x.short_name})` : ""}: ${x.min_score}–${x.max_score}, pas ${x.step}${x.tie_break_priority != null ? `, prioritate departajare ${x.tie_break_priority}` : ""}` +
        (x.description ? `. ${x.description}` : "") +
        (x.scale_labels?.length ? `. Scală: ${x.scale_labels.map((s) => `${s.value}=${s.label}`).join(", ")}` : "") +
        (Object.keys(x.context_hints ?? {}).length ? `. Indicii: ${Object.entries(x.context_hints).map(([k, v]) => `${k}: ${v}`).join("; ")}` : ""),
    );
  }
  if (b.thresholds.length) {
    L.push("\n## Praguri (calificative)");
    for (const t of b.thresholds) L.push(`- ${t.label}: ${t.min_score}–${t.max_score}`);
  }
  if (b.awards.length) {
    L.push("\n## Premii speciale");
    for (const a of b.awards) {
      const f = [a.formats.length ? `formate: ${a.formats.join(", ")}` : "", a.age_groups.length ? `grupe: ${a.age_groups.join(", ")}` : "", a.levels.length ? `niveluri: ${a.levels.join(", ")}` : ""].filter(Boolean).join("; ") || "toți participanții";
      let line = `- ${a.name}${a.prize_label ? ` (${a.prize_label})` : ""}: ${a.winner_count} câștigător(i), eligibili: ${f}`;
      if (staff) {
        const r = computeAward(a, b.entries, computed.results, computed.cascade, b.tieBreaks);
        line += ` | câștigători acum: ${r.winners.map(name).join(", ") || "niciunul (niciun participant eligibil notat)"}${r.tie ? ` | EGALITATE la limită între: ${r.tie.map(name).join(", ")}` : ""} | ${a.is_published ? "publicat" : "nepublicat"}`;
      }
      L.push(line);
    }
  }

  L.push(`\n## Participanți (${b.entries.length})`);
  for (const e of b.entries) L.push(`- ${entryLine(e)}`);

  L.push("\n## Stare live");
  L.push(`Pe scenă acum: ${name(c.active_entry_id)}`);
  const active = c.active_entry_id ? byId.get(c.active_entry_id) : undefined;

  if (staff) {
    L.push("\n### Locuri juriu");
    for (const s of b.seats) {
      const done = active ? b.scores.some((x) => x.seat_id === s.id && x.entry_id === active.id) : false;
      L.push(`- Loc ${s.seat_number}: ${SEAT_STATUS_LABEL[s.status] ?? s.status}${s.judge_name ? `, ${s.judge_name}` : ""}${s.seat_pin ? `, PIN ${s.seat_pin}` : ""}${active ? `, a notat participantul de pe scenă: ${done ? "da" : "nu"}` : ""}`);
    }
    const unlocked = b.scores.filter((x) => x.unlocked_for_edit);
    if (unlocked.length) L.push(`Note deblocate pentru corectură: ${unlocked.map((x) => `${name(x.entry_id)} / loc ${b.seats.find((s) => s.id === x.seat_id)?.seat_number ?? "?"}`).join("; ")}`);
    if (b.alerts.length) L.push(`Alerte nerezolvate: ${b.alerts.map((a) => `${a.kind}${a.message ? ` (${a.message})` : ""} la ${name(a.entry_id)}`).join("; ")}`);
    const open = b.tieBreaks.filter((t) => t.status === "open");
    if (open.length) L.push(`Voturi de departajare deschise: ${open.map((t) => `${t.candidate_entry_ids.map(name).join(" vs ")} (voturi: ${Object.keys(t.votes ?? {}).length})`).join("; ")}`);
    if (computed.podiumTies.length) L.push(`Egalități pe podium nerezolvate: ${computed.podiumTies.map((t) => `${categoryLabel(t.categoryKey)} locul ${t.place}: ${t.entryIds.map(name).join(", ")}`).join("; ")}`);

    L.push("\n### Rezultate pe categorii (calcul curent)");
    for (const k of computed.categories) {
      const rows = b.entries
        .filter((e) => categoryKey(e) === k)
        .map((e) => ({ e, r: computed.results.get(e.id)!, p: computed.places.get(e.id) }))
        .sort((x, y) => (x.p ?? 999) - (y.p ?? 999));
      L.push(`- ${categoryLabel(k)} [${VISIBILITY_LABEL[visibilityOf(b.visibility, k)]}]: ${rows.map(({ e, r, p }) => `${p ?? "—"}. ${e.entry_name} ${n(r.final)} (${r.count} note)`).join("; ")}`);
    }
  } else if (seat) {
    L.push(`Locul tău: ${seat.seat_number} | status: ${SEAT_STATUS_LABEL[seat.status] ?? seat.status}`);
    const mine = b.scores.filter((x) => x.seat_id === seat.id);
    if (active) {
      const s = mine.find((x) => x.entry_id === active.id);
      L.push(`Nota ta pentru participantul de pe scenă: ${s ? `${n(s.total_score)}${s.unlocked_for_edit ? " (deblocată pentru corectură)" : b.competition.collab_jury ? " (trimisă; jurizare colaborativă activă: o poate corecta din butonul Categoria până la publicare)" : " (trimisă, blocată)"}` : "netrimisă"}`);
    }
    L.push(`Note trimise de tine: ${mine.length}`);
    const open = b.tieBreaks.filter((t) => t.status === "open");
    if (open.length) L.push(`Vot de departajare deschis: ${open.map((t) => `${t.candidate_entry_ids.map(name).join(" vs ")} — ai votat: ${t.votes?.[seat.id] ? "da" : "nu"}`).join("; ")}`);
  }
  return L.join("\n");
}
