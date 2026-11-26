import "server-only";
import { db, must } from "./db";
import { randomCode, randomPin } from "./data";

const FORMATS = ["Solo", "Duo", "Grup"];
const AGES = ["Copii 8-11", "Juniori 12-15", "Seniori 16+"];
const LEVELS = ["Începători", "Avansați"];
const CLUBS = ["CS Dinamic", "Clubul Stelele", "Academia Ritm", "AS Energia", "Clubul Orizont"];
const FIRST = ["Ana", "Maria", "Ioana", "Elena", "Sara", "Daria", "Andrei", "Luca", "Matei", "David", "Eva", "Sofia"];
const LAST = ["Popescu", "Ionescu", "Dumitru", "Stan", "Marin", "Tudor", "Georgescu", "Radu", "Stoica", "Matei"];

/** Eveniment demonstrativ — opțional, doar pentru test. */
export async function loadSampleInto(competitionId: string) {
  const client = db();
  must(await client.from("criteria").delete().eq("competition_id", competitionId), "ștergere criterii");
  must(await client.from("placement_thresholds").delete().eq("competition_id", competitionId), "ștergere praguri");
  must(await client.from("special_awards").delete().eq("competition_id", competitionId), "ștergere premii");
  must(await client.from("entries").delete().eq("competition_id", competitionId), "ștergere participanți");

  const scale = [
    { value: 0, label: "Neexecutat" },
    { value: 4, label: "Slab" },
    { value: 6, label: "Satisfăcător" },
    { value: 8, label: "Bine" },
    { value: 10, label: "Excepțional" },
  ];
  const criteria = [
    { name: "Tehnică", short_name: "TEH", description: "Corectitudinea execuției elementelor." },
    { name: "Dificultate", short_name: "DIF", description: "Complexitatea elementelor prezentate." },
    { name: "Artistic", short_name: "ART", description: "Expresivitate, muzicalitate, coregrafie." },
    { name: "Sincron / Prezență", short_name: "SIN", description: "Sincronizare în echipă sau prezență scenică." },
  ].map((c, i) => ({
    ...c,
    competition_id: competitionId,
    min_score: 0,
    max_score: 10,
    step: 0.1,
    scale_labels: scale,
    context_hints:
      i === 3
        ? { Solo: "La solo punctează prezența scenică.", Duo: "Sincron între parteneri.", Grup: "Sincron și formații." }
        : {},
    tie_break_priority: i + 1,
    sort_order: i,
  }));
  must(await client.from("criteria").insert(criteria), "creare criterii");
  must(
    await client.from("placement_thresholds").insert([
      { competition_id: competitionId, label: "Aur", min_score: 34, max_score: 40, sort_order: 0 },
      { competition_id: competitionId, label: "Argint", min_score: 28, max_score: 33.999, sort_order: 1 },
      { competition_id: competitionId, label: "Bronz", min_score: 0, max_score: 27.999, sort_order: 2 },
    ]),
    "creare praguri",
  );
  must(
    await client.from("special_awards").insert([
      { competition_id: competitionId, name: "Marele Premiu", prize_label: "Trofeu", formats: [], age_groups: [], levels: [], winner_count: 1, sort_order: 0 },
      { competition_id: competitionId, name: "Cel mai bun solo", prize_label: "Medalie specială", formats: ["Solo"], age_groups: [], levels: [], winner_count: 1, sort_order: 1 },
      { competition_id: competitionId, name: "Speranța competiției", prize_label: "Diplomă", formats: [], age_groups: ["Copii 8-11"], levels: [], winner_count: 2, sort_order: 2 },
    ]),
    "creare premii",
  );
  const pick = <T,>(arr: T[], i: number) => arr[i % arr.length];
  const entries = Array.from({ length: 36 }, (_, i) => {
    const format = pick(FORMATS, i);
    const n = format === "Solo" ? 1 : format === "Duo" ? 2 : 5;
    const participants = Array.from({ length: n }, (_, k) => `${pick(FIRST, i * 3 + k)} ${pick(LAST, i + k * 7)}`);
    return {
      competition_id: competitionId,
      start_number: 101 + i,
      run_order: i + 1,
      entry_name: format === "Solo" ? participants[0] : `${pick(CLUBS, i)} — ${format} ${Math.floor(i / 3) + 1}`,
      participants,
      club_name: pick(CLUBS, i),
      coach_name: `Antrenor ${pick(LAST, i + 3)}`,
      age_group: pick(AGES, Math.floor(i / 3)),
      level: pick(LEVELS, Math.floor(i / 9)),
      format,
      status: "pending",
    };
  });
  must(await client.from("entries").insert(entries), "creare participanți");
}

export async function createSampleCompetition() {
  const stamp = Date.now().toString(36).slice(-4);
  const comp = must(
    await db()
      .from("competitions")
      .insert({
        name: "Eveniment demonstrativ ScoreStage",
        slug: `demo-${stamp}`,
        event_date: new Date().toISOString().slice(0, 10),
        location: "Sala Polivalentă",
        accent_color: "#7c3aed",
        organizer_code: `ORG-${randomCode(8)}`,
        judge_join_code: randomCode(6),
        num_judges: 3,
        scoring_formula: "average",
        placement_mode: "strict_rank",
        anomaly_spread_threshold: 3,
        status: "draft",
      })
      .select("*")
      .single(),
    "creare competiție demo",
  ) as { id: string; num_judges: number };
  await ensureSeats(comp.id, comp.num_judges);
  await loadSampleInto(comp.id);
  return comp;
}

export async function ensureSeats(competitionId: string, count: number) {
  const existing = must(
    await db().from("judge_seats").select("id, seat_number, status").eq("competition_id", competitionId),
    "citire locuri",
  ) as { id: string; seat_number: number; status: string }[];
  const have = new Set(existing.map((s) => s.seat_number));
  const missing = [];
  for (let n = 1; n <= count; n++) {
    if (!have.has(n)) missing.push({ competition_id: competitionId, seat_number: n, seat_pin: randomPin() });
  }
  if (missing.length) must(await db().from("judge_seats").insert(missing), "creare locuri");
  const extra = existing.filter((s) => s.seat_number > count && s.status === "available").map((s) => s.id);
  if (extra.length) {
    const used = must(await db().from("scores").select("seat_id").in("seat_id", extra), "verificare locuri") as {
      seat_id: string;
    }[];
    const usedSet = new Set(used.map((u) => u.seat_id));
    const del = extra.filter((id) => !usedSet.has(id));
    if (del.length) must(await db().from("judge_seats").delete().in("id", del), "ștergere locuri");
  }
}
