import { after } from "next/server";
import { db, handle, HttpError, must } from "@/lib/server/db";
import { maybeAutoSnapshot } from "@/lib/server/snapshots";
import { seatFromToken } from "@/lib/server/auth";
import { randomToken, recompute } from "@/lib/server/data";
import { categoryKey, judgeTotal, REVEAL_PREFIX, revealedEntries, round } from "@/lib/scoring";
import type { CategoryVisibility, Competition, Criterion, Entry, JudgeSeat, Score, TieBreak } from "@/lib/types";

export const dynamic = "force-dynamic";

type Body = Record<string, unknown> & { action?: string };

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const failed = new Map<string, { n: number; until: number }>();

const PUBLIC_COMP =
  "id, name, slug, event_date, location, logo_url, accent_color, num_judges, scoring_formula, placement_mode, active_entry_id, status";
const PUBLIC_ENTRY =
  "id, competition_id, start_number, run_order, entry_name, participants, club_name, coach_name, age_group, level, format, status, is_locked";

async function compByJoinCode(code: string) {
  const c = must(
    await db().from("competitions").select(PUBLIC_COMP).ilike("judge_join_code", code.replace(/[%_]/g, "")).maybeSingle(),
    "citire competiție",
  );
  if (!c) throw new HttpError(404, "Codul competiției nu este valid.");
  return c as unknown as Competition;
}

/** Jurizare colaborativă (coloană din migrarea 003; lipsa ei = oprită). */
async function collabOn(cid: string) {
  const { data, error } = await db().from("competitions").select("collab_jury").eq("id", cid).maybeSingle();
  return !error && (data as { collab_jury?: boolean } | null)?.collab_jury === true;
}

async function publishedIds(cid: string, entries: Pick<Entry, "id" | "age_group" | "level" | "format">[]) {
  const vis = must(await db().from("category_visibility").select("age_group, level, format, visibility").eq("competition_id", cid), "vizibilitate") as CategoryVisibility[];
  const cats = new Set(vis.filter((v) => v.visibility === "published" && !v.age_group.startsWith(REVEAL_PREFIX)).map(categoryKey));
  const one = revealedEntries(vis);
  return new Set(entries.filter((e) => cats.has(categoryKey(e)) || one.has(e.id)).map((e) => e.id));
}

const publicSeat = (s: JudgeSeat) => ({
  id: s.id,
  seat_number: s.seat_number,
  judge_name: s.judge_name,
  judge_title: s.judge_title,
  signature_svg: s.signature_svg,
  status: s.status,
  competition_id: s.competition_id,
});

function validateScores(criteria: Criterion[], values: Record<string, unknown>) {
  const clean: Record<string, number> = {};
  for (const c of criteria) {
    const v = typeof values[c.id] === "number" ? (values[c.id] as number) : parseFloat(String(values[c.id] ?? ""));
    if (!Number.isFinite(v)) throw new HttpError(400, `Lipsește nota pentru „${c.name}”.`);
    const min = Number(c.min_score);
    const max = Number(c.max_score);
    if (v < min - 1e-9 || v > max + 1e-9) throw new HttpError(400, `Nota pentru „${c.name}” trebuie să fie între ${min} și ${max}.`);
    const steps = (v - min) / Number(c.step);
    if (Math.abs(steps - Math.round(steps)) > 1e-6) throw new HttpError(400, `Nota pentru „${c.name}” nu respectă pasul ${c.step}.`);
    clean[c.id] = round(v);
  }
  return clean;
}

async function act(req: Request, b: Body) {
  switch (b.action) {
    case "lookup": {
      const comp = await compByJoinCode(str(b.joinCode));
      const seats = must(
        await db().from("judge_seats").select("seat_number, status").eq("competition_id", comp.id).order("seat_number"),
        "citire locuri",
      );
      return { competition: comp, seats };
    }

    case "join": {
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
      const code = str(b.joinCode);
      const key = `${ip}|${code.toUpperCase()}`;
      const f = failed.get(key);
      if (f && f.until > Date.now()) throw new HttpError(429, "Prea multe încercări greșite. Încearcă din nou peste un minut.");
      const comp = await compByJoinCode(code);
      const seatNumber = Math.round(Number(b.seatNumber));
      const seat = must(
        await db().from("judge_seats").select("*").eq("competition_id", comp.id).eq("seat_number", seatNumber).maybeSingle(),
        "citire loc",
      ) as JudgeSeat | null;
      if (!seat || seat.seat_pin !== str(b.pin)) {
        const n = (f?.n ?? 0) + 1;
        failed.set(key, { n, until: n >= 5 ? Date.now() + 60_000 : 0 });
        throw new HttpError(401, "Loc sau PIN greșit.");
      }
      failed.delete(key);
      // Același loc poate fi deschis pe mai multe dispozitive (ex. telefon + laptop): primesc același token.
      const token = seat.device_token ?? randomToken();
      if (!seat.device_token) {
        must(await db().from("judge_seats").update({ device_token: token, last_seen_at: new Date().toISOString() }).eq("id", seat.id), "legare dispozitiv");
      }
      return { token, competitionId: comp.id, seat: publicSeat({ ...seat, device_token: token }) };
    }

    case "checkin": {
      const seat = await seatFromToken(req);
      const name = str(b.judgeName);
      if (name.length < 3) throw new HttpError(400, "Completează numele complet.");
      const sig = str(b.signatureSvg);
      if (sig && (sig.length > 200_000 || !sig.startsWith("<svg") || /<script|on\w+=/i.test(sig))) {
        throw new HttpError(400, "Semnătură invalidă.");
      }
      must(
        await db()
          .from("judge_seats")
          .update({
            judge_name: name.slice(0, 120),
            judge_title: str(b.judgeTitle).slice(0, 120) || null,
            signature_svg: sig || seat.signature_svg || null,
            status: seat.status === "approved" ? "approved" : "pending",
            last_seen_at: new Date().toISOString(),
          })
          .eq("id", seat.id),
        "check-in",
      );
      return { ok: true };
    }

    case "state": {
      const seat = await seatFromToken(req);
      const cid = seat.competition_id;
      const [compRes, critRes, scoresRes, tbRes, collab] = await Promise.all([
        db().from("competitions").select(PUBLIC_COMP).eq("id", cid).single(),
        db().from("criteria").select("*").eq("competition_id", cid).order("sort_order"),
        db().from("scores").select("*").eq("seat_id", seat.id),
        db().from("tie_breaks").select("*").eq("competition_id", cid).eq("status", "open"),
        collabOn(cid),
      ]);
      const competition = must(compRes, "competiție") as unknown as Competition;
      const tieBreaks = must(tbRes, "departajări") as TieBreak[];
      const myScores = must(scoresRes, "note") as Score[];
      const ids = new Set<string>();
      if (competition.active_entry_id) ids.add(competition.active_entry_id);
      tieBreaks.forEach((t) => t.candidate_entry_ids.forEach((i) => ids.add(i)));
      const upcoming = must(
        await db()
          .from("entries")
          .select(PUBLIC_ENTRY)
          .eq("competition_id", cid)
          .in("status", ["pending", "on_floor", "reperform", "postponed"])
          .order("run_order")
          .limit(8),
        "program",
      ) as unknown as Entry[];
      const extra = ids.size
        ? (must(await db().from("entries").select(PUBLIC_ENTRY).in("id", [...ids]), "intrări") as unknown as Entry[])
        : [];
      db().from("judge_seats").update({ last_seen_at: new Date().toISOString() }).eq("id", seat.id).then(() => {});
      return {
        competition,
        criteria: must(critRes, "criterii"),
        seat: publicSeat(seat),
        activeEntry: extra.find((e) => e.id === competition.active_entry_id) ?? null,
        upcoming,
        version: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
        collab,
        myScores: myScores.map((s) => ({
          id: s.id,
          entry_id: s.entry_id,
          criteria_scores: s.criteria_scores,
          penalties: s.penalties,
          total_score: s.total_score,
          notes: s.notes,
          unlocked_for_edit: s.unlocked_for_edit,
          submitted_at: s.submitted_at,
        })),
        tieBreaks: tieBreaks.map((t) => ({
          id: t.id,
          category_key: t.category_key,
          special_award_id: t.special_award_id,
          candidates: t.candidate_entry_ids.map((i) => extra.find((e) => e.id === i)).filter(Boolean),
          myVote: t.votes?.[seat.id] ?? null,
        })),
      };
    }

    case "panel": {
      const seat = await seatFromToken(req, { approved: true });
      const cid = seat.competition_id;
      if (!(await collabOn(cid))) throw new HttpError(403, "Jurizarea colaborativă nu este activă.");
      const [comp, all, seats, mine] = await Promise.all([
        db().from("competitions").select("active_entry_id, placement_mode").eq("id", cid).single(),
        db().from("entries").select(`${PUBLIC_ENTRY}, final_score, computed_place, placement_label`).eq("competition_id", cid).order("run_order"),
        db().from("judge_seats").select("id, seat_number, judge_name, status").eq("competition_id", cid).order("seat_number"),
        db().from("scores").select("entry_id, submitted_at").eq("seat_id", seat.id).order("submitted_at", { ascending: false }).limit(1),
      ]);
      const { active_entry_id, placement_mode } = must(comp, "competiție") as Pick<Competition, "active_entry_id" | "placement_mode">;
      const entries = must(all, "program") as unknown as Entry[];
      const keys = [...new Set(entries.map(categoryKey))];
      const last = (must(mine, "note") as { entry_id: string }[])[0]?.entry_id;
      const pick = (id?: string | null) => entries.find((e) => e.id === id);
      const wanted = str(b.categoryKey);
      const key = keys.includes(wanted) ? wanted : categoryKey(pick(active_entry_id) ?? pick(last) ?? entries[0] ?? { age_group: "", level: "", format: "" });
      const list = entries.filter((e) => categoryKey(e) === key);
      const scores = list.length
        ? (must(
            await db().from("scores").select("entry_id, seat_id, criteria_scores, penalties, total_score, notes").in("entry_id", list.map((e) => e.id)),
            "note",
          ) as Score[])
        : [];
      return {
        categoryKey: key,
        categories: keys,
        placementMode: placement_mode,
        activeEntryId: active_entry_id,
        entries: list,
        seats: (must(seats, "locuri") as JudgeSeat[]).filter((s) => s.status === "approved").map((s) => ({ id: s.id, seat_number: s.seat_number, judge_name: s.judge_name })),
        scores: scores.map((s) => ({ ...s, notes: s.seat_id === seat.id ? s.notes : null })),
        published: [...(await publishedIds(cid, list))],
      };
    }

    case "unlock": {
      const seat = await seatFromToken(req);
      const key = `unlock|${seat.id}`;
      const f = failed.get(key);
      if (f && f.until > Date.now()) throw new HttpError(429, "Prea multe încercări greșite. Încearcă din nou peste un minut.");
      if (seat.seat_pin !== str(b.pin)) {
        const n = (f?.n ?? 0) + 1;
        failed.set(key, { n, until: n >= 5 ? Date.now() + 60_000 : 0 });
        throw new HttpError(403, "PIN greșit.");
      }
      failed.delete(key);
      return { ok: true };
    }

    case "heartbeat": {
      const seat = await seatFromToken(req);
      await db().from("judge_seats").update({ last_seen_at: new Date().toISOString() }).eq("id", seat.id);
      return { ok: true, status: seat.status };
    }

    case "submit": {
      const seat = await seatFromToken(req, { approved: true });
      const cid = seat.competition_id;
      after(() => maybeAutoSnapshot(cid).catch(() => {}));
      const entry = must(
        await db().from("entries").select("*").eq("id", str(b.entryId)).eq("competition_id", cid).maybeSingle(),
        "citire intrare",
      ) as Entry | null;
      if (!entry) throw new HttpError(404, "Intrarea nu există.");
      if (entry.status === "dns") throw new HttpError(409, "Participantul este marcat absent (DNS).");
      const criteria = must(await db().from("criteria").select("*").eq("competition_id", cid), "criterii") as Criterion[];
      if (!criteria.length) throw new HttpError(409, "Competiția nu are criterii configurate.");
      const clean = validateScores(criteria, (b.criteria_scores ?? {}) as Record<string, unknown>);
      const penalties = Math.max(0, round(Number(b.penalties) || 0));
      const notes = str(b.notes).slice(0, 1000) || null;
      const existing = must(
        await db().from("scores").select("*").eq("entry_id", entry.id).eq("seat_id", seat.id).maybeSingle(),
        "citire notă",
      ) as Score | null;
      const total = judgeTotal(criteria, clean, penalties);
      const collabEdit = !!existing && (await collabOn(cid));
      if (collabEdit && (await publishedIds(cid, [entry])).size) {
        throw new HttpError(409, "Rezultatul acestui dans e deja publicat. Nota nu se mai poate modifica.");
      }
      if (existing && !existing.unlocked_for_edit && !collabEdit) {
        const same =
          Number(existing.total_score) === total &&
          criteria.every((c) => Number(existing.criteria_scores?.[c.id]) === clean[c.id]) &&
          Number(existing.penalties) === penalties;
        if (same) return { ok: true, duplicate: true };
        throw new HttpError(409, "Nota a fost deja trimisă. Cere deblocarea la masa tehnică pentru corectură.");
      }
      if (entry.is_locked && !existing?.unlocked_for_edit && !collabEdit) {
        throw new HttpError(409, "Intrarea este închisă de masa tehnică.");
      }
      must(
        await db()
          .from("scores")
          .upsert(
            {
              competition_id: cid,
              entry_id: entry.id,
              seat_id: seat.id,
              criteria_scores: clean,
              penalties,
              total_score: total,
              notes,
              submitted_at: new Date().toISOString(),
              unlocked_for_edit: false,
              entered_by_desk: false,
            },
            { onConflict: "entry_id,seat_id" },
          ),
        "salvare notă",
      );
      await recompute(cid);
      return { ok: true, total };
    }

    case "alert": {
      const seat = await seatFromToken(req);
      must(
        await db().from("desk_alerts").insert({
          competition_id: seat.competition_id,
          seat_id: seat.id,
          entry_id: str(b.entryId) || null,
          kind: str(b.kind) || "wrong_entry",
          message: str(b.message).slice(0, 500) || null,
        }),
        "alertă",
      );
      return { ok: true };
    }

    case "vote": {
      const seat = await seatFromToken(req, { approved: true });
      const ok = must(
        await db().rpc("ss_cast_vote", { p_tie_break: str(b.tieBreakId), p_seat: seat.id, p_entry: str(b.entryId) }),
        "vot",
      );
      if (!ok) throw new HttpError(409, "Votul nu mai este posibil (departajarea s-a închis).");
      return { ok: true };
    }

    default:
      throw new HttpError(400, "Acțiune necunoscută.");
  }
}

export async function POST(req: Request) {
  return handle(async () => act(req, (await req.json().catch(() => ({}))) as Body));
}
