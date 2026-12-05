import type {
  Competition,
  Criterion,
  Entry,
  PlacementThreshold,
  Score,
  ScoringFormula,
  SpecialAward,
  TieBreak,
} from "./types";

export const round = (n: number, d = 3) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

export const categoryKey = (e: Pick<Entry, "age_group" | "level" | "format">) =>
  `${e.age_group ?? ""}|${e.level ?? ""}|${e.format ?? ""}`;

/** Dans publicat individual (înainte de categoria lui): rând marcaj în category_visibility. */
export const REVEAL_PREFIX = "#dans:";
export const revealedEntries = (vis: { age_group: string; visibility: string }[]) =>
  new Set(vis.filter((v) => v.visibility === "published" && v.age_group.startsWith(REVEAL_PREFIX)).map((v) => v.age_group.slice(REVEAL_PREFIX.length)));

export const categoryLabel = (key: string) => {
  const parts = key.split("|").filter(Boolean);
  return parts.length ? parts.join(" · ") : "General";
};

export function clampToCriterion(c: Criterion, v: number) {
  const min = Number(c.min_score);
  const max = Number(c.max_score);
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function judgeTotal(criteria: Criterion[], values: Record<string, number>, penalties = 0) {
  let sum = 0;
  for (const c of criteria) {
    const v = values[c.id];
    if (typeof v === "number") sum += clampToCriterion(c, v);
  }
  return round(sum - (Number(penalties) || 0));
}

export function aggregate(totals: number[], formula: ScoringFormula): number | null {
  if (!totals.length) return null;
  const sorted = [...totals].sort((a, b) => a - b);
  const sum = (arr: number[]) => arr.reduce((s, x) => s + x, 0);
  if (formula === "sum") return round(sum(sorted));
  if (formula === "trimmed_average" && sorted.length >= 3) {
    const inner = sorted.slice(1, -1);
    return round(sum(inner) / inner.length);
  }
  return round(sum(sorted) / sorted.length);
}

export interface EntryResult {
  entryId: string;
  final: number | null;
  count: number;
  spread: number;
  totals: number[];
  criterionAvg: Record<string, number>;
}

export function computeEntryResult(
  entryId: string,
  scores: Score[],
  criteria: Criterion[],
  formula: ScoringFormula,
): EntryResult {
  const own = scores.filter((s) => s.entry_id === entryId);
  const totals = own.map((s) => Number(s.total_score));
  const criterionAvg: Record<string, number> = {};
  for (const c of criteria) {
    const vals = own.map((s) => s.criteria_scores?.[c.id]).filter((v): v is number => typeof v === "number");
    if (vals.length) criterionAvg[c.id] = round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }
  return {
    entryId,
    final: aggregate(totals, formula),
    count: own.length,
    spread: totals.length > 1 ? round(Math.max(...totals) - Math.min(...totals)) : 0,
    totals,
    criterionAvg,
  };
}

export function cascadeOrder(competition: Pick<Competition, "tie_break_order">, criteria: Criterion[]): string[] {
  const ids = new Set(criteria.map((c) => c.id));
  const explicit = (competition.tie_break_order ?? []).filter((id) => ids.has(id));
  if (explicit.length) return explicit;
  return criteria
    .filter((c) => c.tie_break_priority !== null && c.tie_break_priority !== undefined)
    .sort((a, b) => Number(a.tie_break_priority) - Number(b.tie_break_priority))
    .map((c) => c.id);
}

export function compareResults(a: EntryResult, b: EntryResult, cascade: string[]) {
  const fa = a.final ?? -Infinity;
  const fb = b.final ?? -Infinity;
  if (fa !== fb) return fb - fa;
  for (const id of cascade) {
    const va = a.criterionAvg[id] ?? -Infinity;
    const vb = b.criterionAvg[id] ?? -Infinity;
    if (va !== vb) return vb - va;
  }
  return 0;
}

export function thresholdLabel(score: number | null, thresholds: PlacementThreshold[]) {
  if (score === null || score === undefined) return null;
  const sorted = [...thresholds].sort((a, b) => Number(b.min_score) - Number(a.min_score));
  const exact = sorted.find((t) => score >= Number(t.min_score) && score <= Number(t.max_score));
  // Notele căzute între praguri (ex. 22,95 între 20–22,9 și 23–25) primesc pragul inferior.
  const t = exact ?? sorted.find((t) => score >= Number(t.min_score) && score <= Number(sorted[0].max_score));
  return t?.label ?? null;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

/** Rangul calificativului (1 = pragul cel mai mare), afișat cu cifră romană în locul numărului de ordine. */
export function thresholdTier(label: string | null | undefined, thresholds: PlacementThreshold[]) {
  if (!label) return null;
  const i = [...thresholds].sort((a, b) => Number(b.min_score) - Number(a.min_score)).findIndex((t) => t.label === label);
  return i < 0 ? null : { tier: i + 1, roman: ROMAN[i] ?? String(i + 1) };
}

const resolvedFor = (tieBreaks: TieBreak[], pred: (t: TieBreak) => boolean) =>
  tieBreaks.filter((t) => t.status === "resolved" && t.winner_entry_id && pred(t));

/** Locuri pentru o categorie (1,1,3 la egalitate perfectă după cascadă, corectat de departajările rezolvate). */
export function rankCategory(results: EntryResult[], cascade: string[], tieBreaks: TieBreak[], catKey: string) {
  const ranked = results.filter((r) => r.final !== null).sort((a, b) => compareResults(a, b, cascade));
  const places = new Map<string, number>();
  const ties: { place: number; entryIds: string[] }[] = [];
  let i = 0;
  while (i < ranked.length) {
    let j = i + 1;
    while (j < ranked.length && compareResults(ranked[i], ranked[j], cascade) === 0) j++;
    let group = ranked.slice(i, j).map((r) => r.entryId);
    let place = i + 1;
    if (group.length > 1) {
      const resolved = resolvedFor(
        tieBreaks,
        (t) => !t.special_award_id && t.category_key === catKey && group.includes(t.winner_entry_id!),
      ).filter((t) => group.every((id) => t.candidate_entry_ids.includes(id)));
      for (const t of resolved) {
        if (!group.includes(t.winner_entry_id!)) continue;
        places.set(t.winner_entry_id!, place);
        group = group.filter((id) => id !== t.winner_entry_id);
        place++;
      }
      if (group.length > 1) ties.push({ place, entryIds: group });
    }
    for (const id of group) places.set(id, place);
    i = j;
  }
  return { places, ties };
}

const DASHES = /[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g;

/** Unifică liniuțele (– — → -) și spațiile multiple. */
export const cleanText = (s: string) => s.replace(DASHES, "-").replace(/\s+/g, " ").trim();

/** Cheie de comparare: fără diacritice, liniuțe unificate, fără majuscule și spații în plus. */
export const matchKey = (s: string | null | undefined) =>
  cleanText((s ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, ""))
    .replace(/\s*([-/])\s*/g, "$1")
    .toLowerCase();

export function awardEligible(award: SpecialAward, e: Entry) {
  const ok = (list: string[], v: string) => !list?.length || list.some((x) => matchKey(x) === matchKey(v));
  return e.status !== "dns" && ok(award.formats, e.format) && ok(award.age_groups, e.age_group) && ok(award.levels, e.level);
}

export interface AwardResult {
  awardId: string;
  winners: string[];
  tie: string[] | null;
}

export function computeAward(
  award: SpecialAward,
  entries: Entry[],
  results: Map<string, EntryResult>,
  cascade: string[],
  tieBreaks: TieBreak[],
): AwardResult {
  const eligible = entries
    .filter((e) => awardEligible(award, e))
    .map((e) => results.get(e.id))
    .filter((r): r is EntryResult => !!r && r.final !== null)
    .sort((a, b) => compareResults(a, b, cascade));
  const n = award.winner_count;
  if (eligible.length <= n) return { awardId: award.id, winners: eligible.map((r) => r.entryId), tie: null };
  const cutoff = eligible[n - 1];
  const better = eligible.filter((r) => compareResults(r, cutoff, cascade) < 0).map((r) => r.entryId);
  let group = eligible.filter((r) => compareResults(r, cutoff, cascade) === 0).map((r) => r.entryId);
  let slots = n - better.length;
  const winners = [...better];
  for (const t of resolvedFor(tieBreaks, (t) => t.special_award_id === award.id)) {
    if (slots <= 0) break;
    if (group.includes(t.winner_entry_id!)) {
      winners.push(t.winner_entry_id!);
      group = group.filter((id) => id !== t.winner_entry_id);
      slots--;
    }
  }
  if (slots <= 0) return { awardId: award.id, winners, tie: null };
  if (group.length <= slots) return { awardId: award.id, winners: [...winners, ...group], tie: null };
  return { awardId: award.id, winners, tie: group };
}

/** Rezultate complete pentru o competiție (folosit de server pentru recalculare și afișare). */
export function computeAll(
  competition: Competition,
  criteria: Criterion[],
  thresholds: PlacementThreshold[],
  entries: Entry[],
  scores: Score[],
  tieBreaks: TieBreak[],
) {
  const cascade = cascadeOrder(competition, criteria);
  const results = new Map<string, EntryResult>();
  for (const e of entries) {
    const r = computeEntryResult(e.id, scores, criteria, competition.scoring_formula);
    if (e.status === "dns") r.final = null;
    results.set(e.id, r);
  }
  const byCat = new Map<string, Entry[]>();
  for (const e of entries) {
    const k = categoryKey(e);
    if (!byCat.has(k)) byCat.set(k, []);
    byCat.get(k)!.push(e);
  }
  const places = new Map<string, number>();
  const podiumTies: { categoryKey: string; place: number; entryIds: string[] }[] = [];
  for (const [k, list] of byCat) {
    const r = rankCategory(
      list.map((e) => results.get(e.id)!),
      cascade,
      tieBreaks,
      k,
    );
    r.places.forEach((p, id) => places.set(id, p));
    if (competition.placement_mode !== "thresholds") for (const t of r.ties) if (t.place <= 3) podiumTies.push({ categoryKey: k, ...t });
  }
  const rows = entries.map((e) => {
    const r = results.get(e.id)!;
    return {
      id: e.id,
      final_score: r.final,
      computed_place: places.get(e.id) ?? null,
      placement_label: competition.placement_mode === "thresholds" ? thresholdLabel(r.final, thresholds) : null,
    };
  });
  return { cascade, results, places, podiumTies, rows, categories: [...byCat.keys()].sort() };
}
