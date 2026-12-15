import { after } from "next/server";
import { db, fetchAll, handle, HttpError, must } from "@/lib/server/db";
import { ANNOUNCE_KIND, TONES, type Tone } from "@/lib/announce";
import { assertCompetition, requireStaff, requireSuper, type Staff } from "@/lib/server/auth";
import { loadBundle, loadCompetition, randomCode, randomPin, recompute } from "@/lib/server/data";
import { attachRulebook } from "@/lib/server/rulebookStore";
import { removeLogo, saveLogo } from "@/lib/server/logoStore";
import { compactSnapshots, forgetDeleted, listDeleted, listSnapshots, markDeleted, maybeAutoSnapshot, restoreSnapshot, takeSnapshot } from "@/lib/server/snapshots";
import { createSampleCompetition, ensureSeats, loadSampleInto } from "@/lib/server/sample";
import { judgeTotal, REVEAL_PREFIX, round } from "@/lib/scoring";
import type { Criterion, Entry, EntryStatus, Visibility } from "@/lib/types";

export const dynamic = "force-dynamic";

type Body = Record<string, unknown> & { action?: string; competitionId?: string };

const COMP_FIELDS = [
  "name",
  "slug",
  "event_date",
  "location",
  "logo_url",
  "accent_color",
  "organizer_code",
  "judge_join_code",
  "num_judges",
  "scoring_formula",
  "placement_mode",
  "anomaly_spread_threshold",
  "status",
  "tie_break_order",
] as const;

const ENTRY_STATUSES: EntryStatus[] = ["pending", "on_floor", "completed", "dns", "postponed", "reperform"];
const VISIBILITIES: Visibility[] = ["live_only", "desk_ready", "published"];

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strOrNull = (v: unknown) => str(v) || null;
const strArr = (v: unknown) =>
  Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : typeof v === "string" ? splitList(v) : [];
const splitList = (s: string) =>
  s
    .split(/[;,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
const num = (v: unknown, d = 0) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : d;
};

async function entryOf(competitionId: string, entryId: string) {
  const e = must(
    await db().from("entries").select("*").eq("id", entryId).eq("competition_id", competitionId).maybeSingle(),
    "citire participant",
  );
  if (!e) throw new HttpError(404, "Participantul nu există.");
  return e as Entry;
}

async function sanitizeCompetition(input: Record<string, unknown>, isNew: boolean) {
  const c: Record<string, unknown> = {};
  for (const k of COMP_FIELDS) if (k in input) c[k] = input[k];
  if ("name" in c) {
    c.name = str(c.name);
    if (!c.name) throw new HttpError(400, "Numele competiției este obligatoriu.");
  }
  if ("slug" in c || isNew) {
    const slug = str(c.slug || c.name)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    if (!slug) throw new HttpError(400, "Slug invalid.");
    c.slug = slug;
  }
  for (const k of ["event_date", "location", "logo_url"]) if (k in c) c[k] = strOrNull(c[k]);
  if ("accent_color" in c) c.accent_color = /^#[0-9a-fA-F]{6}$/.test(str(c.accent_color)) ? str(c.accent_color) : "#7c3aed";
  if ("organizer_code" in c || isNew) c.organizer_code = str(c.organizer_code) || `ORG-${randomCode(8)}`;
  if ("judge_join_code" in c || isNew) c.judge_join_code = (str(c.judge_join_code) || randomCode(6)).toUpperCase();
  if ("num_judges" in c) c.num_judges = Math.min(50, Math.max(1, Math.round(num(c.num_judges, 3))));
  if ("anomaly_spread_threshold" in c) c.anomaly_spread_threshold = num(c.anomaly_spread_threshold, 2);
  if ("tie_break_order" in c) c.tie_break_order = strArr(c.tie_break_order);
  if (c.organizer_code && c.organizer_code === process.env.ADMIN_SECRET) {
    throw new HttpError(400, "Codul de organizator nu poate fi egal cu ADMIN_SECRET.");
  }
  return c;
}

function friendlyDbError(message: string) {
  if (message.includes("competitions_slug_key")) return "Slug-ul este deja folosit de altă competiție.";
  if (message.includes("organizer_code")) return "Codul de organizator este deja folosit.";
  if (message.includes("judge_join_code")) return "Codul de juriu este deja folosit.";
  return message;
}

function sanitizeEntry(e: Record<string, unknown>, competitionId: string, i: number) {
  const name = str(e.entry_name);
  const participants = strArr(e.participants);
  if (!name && !participants.length) throw new HttpError(400, `Rândul ${i + 1}: lipsește numele.`);
  const status = ENTRY_STATUSES.includes(e.status as EntryStatus) ? (e.status as EntryStatus) : "pending";
  const sn = e.start_number === null || e.start_number === "" || e.start_number === undefined ? null : Math.round(num(e.start_number));
  const row: Record<string, unknown> = {
    competition_id: competitionId,
    start_number: sn,
    run_order: Math.round(num(e.run_order, i + 1)),
    entry_name: name || participants.join(", "),
    participants,
    club_name: strOrNull(e.club_name),
    coach_name: strOrNull(e.coach_name),
    age_group: str(e.age_group),
    level: str(e.level),
    format: str(e.format),
    status,
    is_locked: Boolean(e.is_locked),
  };
  if (typeof e.id === "string" && e.id) row.id = e.id;
  return row;
}

async function replaceList(
  table: "criteria" | "placement_thresholds" | "special_awards",
  competitionId: string,
  rows: Record<string, unknown>[],
) {
  const existing = must(await db().from(table).select("id").eq("competition_id", competitionId), "citire listă") as {
    id: string;
  }[];
  const keep = new Set(rows.map((r) => r.id).filter(Boolean));
  const del = existing.map((r) => r.id).filter((id) => !keep.has(id));
  if (del.length) must(await db().from(table).delete().in("id", del), "ștergere");
  const withId = rows.filter((r) => r.id);
  const withoutId = rows.filter((r) => !r.id);
  if (withId.length) must(await db().from(table).upsert(withId), "salvare");
  if (withoutId.length) must(await db().from(table).insert(withoutId), "salvare");
}

async function notLive(id: string, label: string) {
  const { data } = await db().from("competitions").select("status").eq("id", id).maybeSingle();
  if ((data as { status?: string } | null)?.status === "live") {
    throw new HttpError(409, `Gala este Live, așa că „${label}” este blocat. Treci gala pe Ciornă sau Încheiată dacă chiar vrei să faci asta.`);
  }
}

async function act(staff: Staff, b: Body) {
  const action = b.action;
  const cid = () => assertCompetition(staff, b.competitionId);

  switch (action) {
    case "whoami":
      return { role: staff.role, competitionId: staff.competitionId };

    case "list": {
      let q = db()
        .from("competitions")
        .select("id, name, slug, event_date, location, status, accent_color, organizer_code, judge_join_code, created_at")
        .order("created_at", { ascending: false });
      if (staff.role === "organizer") q = q.eq("id", staff.competitionId!);
      return { competitions: must(await q, "listare") };
    }

    case "get": {
      const id = cid();
      const bundle = await loadBundle(id);
      if (bundle.competition.status === "live") after(() => maybeAutoSnapshot(id).catch(() => {}));
      return bundle;
    }

    case "traffic": {
      const { data, error } = await db().rpc("ss_traffic_stats", { p_competition: cid() });
      if (error) return { ready: false, stats: null };
      return { ready: true, stats: data };
    }

    case "listSnapshots":
      return { snapshots: await listSnapshots(cid()) };

    case "takeSnapshot":
      return { snapshot: await takeSnapshot(cid(), "manual") };

    case "compactSnapshots":
      return await compactSnapshots(cid());

    case "restoreSnapshot": {
      const id = cid();
      await restoreSnapshot(id, str(b.file));
      await recompute(id);
      return { ok: true };
    }

    case "listDeleted":
      requireSuper(staff);
      return { deleted: await listDeleted() };

    case "forgetDeleted":
      requireSuper(staff);
      await removeLogo(str(b.competitionId));
      return forgetDeleted(str(b.competitionId));

    case "saveCompetition": {
      const input = (b.competition ?? {}) as Record<string, unknown>;
      const id = typeof input.id === "string" ? input.id : null;
      if (!id) requireSuper(staff);
      else assertCompetition(staff, id);
      const row = await sanitizeCompetition(input, !id);
      const res = id
        ? await db().from("competitions").update(row).eq("id", id).select("*").single()
        : await db().from("competitions").insert(row).select("*").single();
      if (res.error) throw new HttpError(400, friendlyDbError(res.error.message));
      const comp = res.data as { id: string; num_judges: number };
      await ensureSeats(comp.id, comp.num_judges);
      if (id) await recompute(comp.id);
      return { competition: comp };
    }

    case "deleteCompetition": {
      requireSuper(staff);
      await notLive(cid(), "Șterge competiția");
      const snap = await takeSnapshot(cid(), "deleteCompetition");
      const comp = await loadCompetition(cid());
      await markDeleted(cid(), comp.name, snap.file);
      must(await db().from("competitions").update({ active_entry_id: null }).eq("id", cid()), "ștergere");
      must(await db().from("competitions").delete().eq("id", cid()), "ștergere competiție");
      return { ok: true };
    }

    case "createSample": {
      requireSuper(staff);
      return { competition: await createSampleCompetition() };
    }

    case "loadSample": {
      const id = cid();
      await notLive(id, "Încarcă date demo");
      await takeSnapshot(id, "loadSample");
      await db().from("competitions").update({ active_entry_id: null }).eq("id", id);
      await loadSampleInto(id);
      return { ok: true };
    }

    case "clearData": {
      const id = cid();
      await notLive(id, "Golește participanții și notele");
      await takeSnapshot(id, "clearData");
      must(await db().from("competitions").update({ active_entry_id: null }).eq("id", id), "resetare");
      for (const t of ["tie_breaks", "desk_alerts", "scores", "entries", "category_visibility"]) {
        must(await db().from(t).delete().eq("competition_id", id), `ștergere ${t}`);
      }
      if (b.includeRules) {
        for (const t of ["special_awards", "placement_thresholds", "criteria"]) {
          must(await db().from(t).delete().eq("competition_id", id), `ștergere ${t}`);
        }
      }
      return { ok: true };
    }

    case "resetScores": {
      const id = cid();
      await notLive(id, "Resetează notările");
      await takeSnapshot(id, "resetScores");
      must(await db().from("competitions").update({ active_entry_id: null }).eq("id", id), "resetare");
      for (const t of ["tie_breaks", "desk_alerts", "scores", "category_visibility"]) {
        must(await db().from(t).delete().eq("competition_id", id), `ștergere ${t}`);
      }
      must(
        await db().from("entries").update({ status: "pending", is_locked: false, final_score: null, computed_place: null, placement_label: null }).eq("competition_id", id),
        "resetare participanți",
      );
      must(await db().from("special_awards").update({ is_published: false }).eq("competition_id", id), "resetare premii");
      return { ok: true };
    }

    case "saveCriteria": {
      const id = cid();
      const rows = ((b.criteria ?? []) as Record<string, unknown>[]).map((c, i) => {
        const name = str(c.name);
        if (!name) throw new HttpError(400, `Criteriul ${i + 1} nu are nume.`);
        const min = num(c.min_score, 0);
        const max = num(c.max_score, 10);
        if (max <= min) throw new HttpError(400, `Criteriul „${name}”: maximul trebuie să fie mai mare decât minimul.`);
        return {
          ...(typeof c.id === "string" && c.id ? { id: c.id } : {}),
          competition_id: id,
          name,
          short_name: strOrNull(c.short_name),
          description: strOrNull(c.description),
          context_hints: typeof c.context_hints === "object" && c.context_hints ? c.context_hints : {},
          scale_labels: Array.isArray(c.scale_labels) ? c.scale_labels : [],
          min_score: min,
          max_score: max,
          step: Math.max(0.001, num(c.step, 0.5)),
          tie_break_priority: c.tie_break_priority === null || c.tie_break_priority === "" || c.tie_break_priority === undefined ? null : Math.round(num(c.tie_break_priority)),
          sort_order: i,
        };
      });
      await replaceList("criteria", id, rows);
      await recompute(id);
      return { ok: true };
    }

    case "saveThresholds": {
      const id = cid();
      const rows = ((b.thresholds ?? []) as Record<string, unknown>[]).map((t, i) => ({
        ...(typeof t.id === "string" && t.id ? { id: t.id } : {}),
        competition_id: id,
        label: str(t.label) || `Prag ${i + 1}`,
        min_score: num(t.min_score),
        max_score: num(t.max_score),
        sort_order: i,
      }));
      await replaceList("placement_thresholds", id, rows);
      await recompute(id);
      return { ok: true };
    }

    case "saveAwards": {
      const id = cid();
      const rows = ((b.awards ?? []) as Record<string, unknown>[]).map((a, i) => ({
        ...(typeof a.id === "string" && a.id ? { id: a.id } : {}),
        competition_id: id,
        name: str(a.name) || `Premiu ${i + 1}`,
        prize_label: strOrNull(a.prize_label),
        formats: strArr(a.formats),
        age_groups: strArr(a.age_groups),
        levels: strArr(a.levels),
        winner_count: Math.max(1, Math.round(num(a.winner_count, 1))),
        sort_order: i,
        is_published: Boolean(a.is_published),
      }));
      await replaceList("special_awards", id, rows);
      return { ok: true };
    }

    case "publishAward": {
      const id = cid();
      must(
        await db().from("special_awards").update({ is_published: Boolean(b.published) }).eq("id", str(b.awardId)).eq("competition_id", id),
        "publicare premiu",
      );
      return { ok: true };
    }

    case "upsertEntries": {
      const id = cid();
      const list = (b.entries ?? []) as Record<string, unknown>[];
      if (list.length > 5000) throw new HttpError(400, "Maxim 5000 de rânduri pe import.");
      const rows = list.map((e, i) => sanitizeEntry(e, id, i));
      if (b.replace) {
        await takeSnapshot(id, "replaceEntries");
        must(await db().from("competitions").update({ active_entry_id: null }).eq("id", id), "resetare");
        must(await db().from("entries").delete().eq("competition_id", id), "ștergere participanți");
      }
      const withId = rows.filter((r) => r.id);
      const withoutId = rows.filter((r) => !r.id);
      if (withId.length) {
        const own = new Set((await fetchAll<{ id: string }>("entries", "id", [{ col: "competition_id", eq: id }])).map((r) => r.id));
        if (withId.some((r) => !own.has(r.id as string))) throw new HttpError(400, "Unele rânduri nu aparțin acestei competiții.");
      }
      for (let i = 0; i < withId.length; i += 500) {
        must(await db().from("entries").upsert(withId.slice(i, i + 500)), "salvare participanți");
      }
      for (let i = 0; i < withoutId.length; i += 500) {
        must(await db().from("entries").insert(withoutId.slice(i, i + 500)), "import participanți");
      }
      await recompute(id);
      return { ok: true, count: rows.length };
    }

    case "deleteEntries": {
      const id = cid();
      const ids = strArr(b.ids);
      if (ids.length) await takeSnapshot(id, "deleteEntries");
      if (ids.length) must(await db().from("entries").delete().eq("competition_id", id).in("id", ids), "ștergere");
      await recompute(id);
      return { ok: true };
    }

    case "renumberRunOrder": {
      const id = cid();
      const ids = strArr(b.ids);
      const rows = await fetchAll<Entry>("entries", "*", [{ col: "competition_id", eq: id }]);
      const byId = new Map(rows.map((r) => [r.id, r]));
      const updated = ids
        .map((eid, i) => byId.get(eid) && { ...byId.get(eid)!, run_order: i + 1 })
        .filter(Boolean) as Entry[];
      for (let i = 0; i < updated.length; i += 500) {
        must(await db().from("entries").upsert(updated.slice(i, i + 500)), "reordonare");
      }
      return { ok: true };
    }

    // ---------------- Juriu ----------------
    case "approveSeat":
    case "rejectSeat":
    case "resetSeat":
    case "regeneratePin": {
      const id = cid();
      const seatId = str(b.seatId);
      const patch =
        action === "approveSeat"
          ? { status: "approved" }
          : action === "rejectSeat"
            ? { status: "available", device_token: null }
            : action === "resetSeat"
              ? { status: "available", device_token: null, last_seen_at: null }
              : { seat_pin: randomPin(), status: "available", device_token: null };
      must(await db().from("judge_seats").update(patch).eq("id", seatId).eq("competition_id", id), "actualizare loc");
      return { ok: true };
    }

    case "removeJudge": {
      const id = cid();
      await notLive(id, "Șterge juratul");
      await takeSnapshot(id, "removeJudge");
      const seatId = str(b.seatId);
      must(await db().from("judge_seats").delete().eq("id", seatId).eq("competition_id", id), "ștergere jurat");
      const comp = await loadCompetition(id);
      await ensureSeats(id, comp.num_judges);
      await recompute(id);
      return { ok: true };
    }

    // ---------------- Masa tehnică ----------------
    case "setCompetitionStatus": {
      const id = cid();
      const status = str(b.status);
      if (!["draft", "live", "completed"].includes(status)) throw new HttpError(400, "Status invalid.");
      must(await db().from("competitions").update({ status }).eq("id", id), "status competiție");
      return { ok: true };
    }

    case "setActive": {
      const id = cid();
      const entryId = strOrNull(b.entryId);
      const comp = await loadCompetition(id);
      const next = entryId ? await entryOf(id, entryId) : null;
      // Întâi mutăm scena, ca o citire făcută între pași să nu arate dansul anterior ca fiind pe scenă.
      must(await db().from("competitions").update({ active_entry_id: entryId }).eq("id", id), "intrare activă");
      if (comp.active_entry_id && comp.active_entry_id !== entryId) {
        const prev = must(await db().from("entries").select("id,status").eq("id", comp.active_entry_id).maybeSingle(), "citire");
        if (prev && (prev as Entry).status === "on_floor") {
          const [{ count: scored }, { count: approved }] = await Promise.all([
            db().from("scores").select("id", { count: "exact", head: true }).eq("entry_id", comp.active_entry_id),
            db().from("judge_seats").select("id", { count: "exact", head: true }).eq("competition_id", id).eq("status", "approved"),
          ]);
          const done = (scored ?? 0) > 0 && (scored ?? 0) >= (approved ?? 0);
          must(
            await db().from("entries").update(done ? { status: "completed", is_locked: true } : { status: "pending" }).eq("id", comp.active_entry_id),
            "actualizare intrare anterioară",
          );
        }
      }
      if (next) must(await db().from("entries").update({ status: "on_floor", is_locked: false }).eq("id", next.id), "intrare pe scenă");
      return { ok: true };
    }

    case "setEntryStatus": {
      const id = cid();
      const e = await entryOf(id, str(b.entryId));
      const status = str(b.status) as EntryStatus;
      if (!ENTRY_STATUSES.includes(status)) throw new HttpError(400, "Status invalid.");
      const patch: Record<string, unknown> = { status };
      if (status === "completed") patch.is_locked = true;
      if (["postponed", "reperform", "pending", "on_floor"].includes(status)) patch.is_locked = false;
      if (status === "reperform" && b.clearScores) {
        must(await db().from("scores").delete().eq("entry_id", e.id), "ștergere note");
      }
      must(await db().from("entries").update(patch).eq("id", e.id), "status intrare");
      if (status === "on_floor") must(await db().from("competitions").update({ active_entry_id: e.id }).eq("id", id), "intrare activă");
      await recompute(id);
      return { ok: true };
    }

    case "setEntryLock": {
      const id = cid();
      const e = await entryOf(id, str(b.entryId));
      must(await db().from("entries").update({ is_locked: Boolean(b.locked) }).eq("id", e.id), "blocare");
      return { ok: true };
    }

    case "backupScore": {
      const id = cid();
      const e = await entryOf(id, str(b.entryId));
      const seatId = str(b.seatId);
      const seat = must(await db().from("judge_seats").select("id").eq("id", seatId).eq("competition_id", id).maybeSingle(), "citire loc");
      if (!seat) throw new HttpError(404, "Locul de jurat nu există.");
      const criteria = must(await db().from("criteria").select("*").eq("competition_id", id), "citire criterii") as Criterion[];
      const values = (b.criteria_scores ?? {}) as Record<string, number>;
      const clean: Record<string, number> = {};
      for (const c of criteria) {
        const v = num(values[c.id], NaN);
        if (!Number.isFinite(v)) throw new HttpError(400, `Lipsește nota pentru „${c.name}”.`);
        if (v < Number(c.min_score) || v > Number(c.max_score)) throw new HttpError(400, `Nota pentru „${c.name}” e în afara scalei.`);
        clean[c.id] = round(v);
      }
      const penalties = Math.max(0, num(b.penalties));
      must(
        await db()
          .from("scores")
          .upsert(
            {
              competition_id: id,
              entry_id: e.id,
              seat_id: seatId,
              criteria_scores: clean,
              penalties,
              total_score: judgeTotal(criteria, clean, penalties),
              notes: strOrNull(b.notes),
              submitted_at: new Date().toISOString(),
              unlocked_for_edit: false,
              entered_by_desk: true,
            },
            { onConflict: "entry_id,seat_id" },
          ),
        "salvare notă",
      );
      await recompute(id);
      return { ok: true };
    }

    case "importScores": {
      const id = cid();
      const items = Array.isArray(b.items) ? (b.items as Record<string, unknown>[]).slice(0, 5000) : [];
      const [criteria, seats, entries, existing] = await Promise.all([
        fetchAll<Criterion>("criteria", "*", [{ col: "competition_id", eq: id }]),
        fetchAll<{ id: string }>("judge_seats", "id", [{ col: "competition_id", eq: id }]),
        fetchAll<{ id: string }>("entries", "id", [{ col: "competition_id", eq: id }]),
        fetchAll<{ entry_id: string; seat_id: string }>("scores", "entry_id,seat_id", [{ col: "competition_id", eq: id }]),
      ]);
      const seatIds = new Set(seats.map((x) => x.id));
      const entryIds = new Set(entries.map((x) => x.id));
      const have = new Set(existing.map((x) => `${x.entry_id}|${x.seat_id}`));
      const rows = [];
      let skipped = 0;
      for (const it of items) {
        const entryId = str(it.entryId);
        const seatId = str(it.seatId);
        if (!entryIds.has(entryId) || !seatIds.has(seatId)) throw new HttpError(400, "Fișierul nu aparține acestei competiții.");
        if (have.has(`${entryId}|${seatId}`)) {
          skipped++;
          continue;
        }
        const values = (it.criteria_scores ?? {}) as Record<string, unknown>;
        const clean: Record<string, number> = {};
        for (const c of criteria) {
          const v = num(values[c.id], NaN);
          if (!Number.isFinite(v) || v < Number(c.min_score) || v > Number(c.max_score)) throw new HttpError(400, `Notă invalidă pentru „${c.name}”.`);
          clean[c.id] = round(v);
        }
        const penalties = Math.max(0, num(it.penalties));
        have.add(`${entryId}|${seatId}`);
        rows.push({
          competition_id: id,
          entry_id: entryId,
          seat_id: seatId,
          criteria_scores: clean,
          penalties,
          total_score: judgeTotal(criteria, clean, penalties),
          submitted_at: new Date().toISOString(),
          unlocked_for_edit: false,
          entered_by_desk: true,
        });
      }
      if (rows.length) {
        await takeSnapshot(id, "importScores");
        for (let i = 0; i < rows.length; i += 500) {
          must(await db().from("scores").upsert(rows.slice(i, i + 500), { onConflict: "entry_id,seat_id", ignoreDuplicates: true }), "import note");
        }
        await recompute(id);
      }
      return { added: rows.length, skipped };
    }

    case "unlockScore":
    case "deleteScore": {
      const id = cid();
      const scoreId = str(b.scoreId);
      if (action === "unlockScore") {
        must(await db().from("scores").update({ unlocked_for_edit: true }).eq("id", scoreId).eq("competition_id", id), "deblocare");
      } else {
        must(await db().from("scores").delete().eq("id", scoreId).eq("competition_id", id), "ștergere notă");
        await recompute(id);
      }
      return { ok: true };
    }

    case "setVisibility": {
      const id = cid();
      const visibility = str(b.visibility) as Visibility;
      if (!VISIBILITIES.includes(visibility)) throw new HttpError(400, "Vizibilitate invalidă.");
      must(
        await db()
          .from("category_visibility")
          .upsert(
            { competition_id: id, age_group: str(b.age_group), level: str(b.level), format: str(b.format), visibility },
            { onConflict: "competition_id,age_group,level,format" },
          ),
        "vizibilitate",
      );
      if (b.clearEntries) {
        const ids: { id: string }[] = must(
          await db().from("entries").select("id").eq("competition_id", id).eq("age_group", str(b.age_group)).eq("level", str(b.level)).eq("format", str(b.format)),
          "citire",
        );
        if (ids.length) must(await db().from("category_visibility").delete().eq("competition_id", id).in("age_group", ids.map((e) => `${REVEAL_PREFIX}${e.id}`)), "retragere dansuri");
      }
      return { ok: true };
    }

    case "revealEntry": {
      const id = cid();
      const e = await entryOf(id, str(b.entryId));
      const age_group = `${REVEAL_PREFIX}${e.id}`;
      if (b.published)
        must(await db().from("category_visibility").upsert({ competition_id: id, age_group, level: "", format: "", visibility: "published" }, { onConflict: "competition_id,age_group,level,format" }), "publicare dans");
      else must(await db().from("category_visibility").delete().eq("competition_id", id).eq("age_group", age_group), "retragere dans");
      return { ok: true };
    }

    case "resolveAlert": {
      const id = cid();
      must(await db().from("desk_alerts").update({ resolved: true }).eq("id", str(b.alertId)).eq("competition_id", id), "alertă");
      return { ok: true };
    }

    case "announce": {
      const id = cid();
      const text = str(b.text).slice(0, 160);
      if (!text) throw new HttpError(400, "Scrie textul anunțului.");
      const tone: Tone = TONES.includes(b.tone as Tone) ? (b.tone as Tone) : "info";
      must(await db().from("desk_alerts").insert({ competition_id: id, kind: ANNOUNCE_KIND, message: JSON.stringify({ text, tone }) }), "anunț");
      return { ok: true };
    }

    case "endAnnouncement": {
      const id = cid();
      must(await db().from("desk_alerts").update({ resolved: true }).eq("id", str(b.alertId)).eq("competition_id", id).eq("kind", ANNOUNCE_KIND), "anunț");
      return { ok: true };
    }

    case "openTieBreak": {
      const id = cid();
      const candidates = strArr(b.candidateEntryIds);
      if (candidates.length < 2) throw new HttpError(400, "Departajarea necesită cel puțin 2 candidați.");
      const own = must(await db().from("entries").select("id").eq("competition_id", id).in("id", candidates), "verificare") as { id: string }[];
      if (own.length !== candidates.length) throw new HttpError(400, "Candidați invalizi.");
      must(await db().from("tie_breaks").delete().eq("competition_id", id).eq("status", "open").eq("category_key", str(b.categoryKey)), "curățare");
      must(
        await db().from("tie_breaks").insert({
          competition_id: id,
          special_award_id: strOrNull(b.specialAwardId),
          category_key: str(b.categoryKey),
          candidate_entry_ids: candidates,
          status: "open",
          votes: {},
        }),
        "deschidere departajare",
      );
      return { ok: true };
    }

    case "resolveTieBreak": {
      const id = cid();
      const tb = must(await db().from("tie_breaks").select("*").eq("id", str(b.tieBreakId)).eq("competition_id", id).maybeSingle(), "citire") as {
        id: string;
        candidate_entry_ids: string[];
        votes: Record<string, string>;
      } | null;
      if (!tb) throw new HttpError(404, "Departajarea nu există.");
      let winner = strOrNull(b.winnerEntryId);
      if (!winner) {
        const tally = new Map<string, number>();
        for (const v of Object.values(tb.votes ?? {})) tally.set(v, (tally.get(v) ?? 0) + 1);
        const sorted = [...tally.entries()].sort((a, c) => c[1] - a[1]);
        if (!sorted.length) throw new HttpError(400, "Nu există voturi. Alege manual câștigătorul.");
        if (sorted.length > 1 && sorted[0][1] === sorted[1][1]) throw new HttpError(409, "Voturile sunt egale. Alege manual câștigătorul.");
        winner = sorted[0][0];
      }
      if (!tb.candidate_entry_ids.includes(winner)) throw new HttpError(400, "Câștigătorul trebuie să fie unul dintre candidați.");
      must(await db().from("tie_breaks").update({ status: "resolved", winner_entry_id: winner }).eq("id", tb.id), "rezolvare");
      await recompute(id);
      return { ok: true };
    }

    case "deleteTieBreak": {
      const id = cid();
      must(await db().from("tie_breaks").delete().eq("id", str(b.tieBreakId)).eq("competition_id", id), "ștergere");
      await recompute(id);
      return { ok: true };
    }

    case "attachRulebook": {
      return { ok: await attachRulebook(cid(), str(b.docKey)) };
    }
    case "uploadLogo": {
      const id = cid();
      let url: string;
      try {
        url = await saveLogo(id, str(b.data), str(b.mimeType));
      } catch (e) {
        throw new HttpError(400, (e as Error).message);
      }
      must(await db().from("competitions").update({ logo_url: url }).eq("id", id), "salvare logo");
      return { ok: true, logo_url: url };
    }
    case "removeLogo": {
      const id = cid();
      must(await db().from("competitions").update({ logo_url: null }).eq("id", id), "ștergere logo");
      await removeLogo(id);
      return { ok: true };
    }
    case "setPublicScores": {
      const { error } = await db().from("competitions").update({ public_scores: b.enabled === true }).eq("id", cid());
      if (error) {
        if (/public_scores/.test(error.message)) throw new HttpError(409, "Rulează întâi în Supabase migrarea 004_public_scores.sql.");
        throw new HttpError(400, error.message);
      }
      return { ok: true };
    }

    case "setScreenQr": {
      const { error } = await db().from("competitions").update({ screen_qr: b.enabled === true }).eq("id", cid());
      if (error) {
        if (/screen_qr/.test(error.message)) throw new HttpError(409, "Rulează întâi în Supabase migrarea 005_screen_qr.sql.");
        throw new HttpError(400, error.message);
      }
      return { ok: true };
    }

    case "setCollabJury": {
      const id = cid();
      const { error } = await db().from("competitions").update({ collab_jury: b.enabled === true }).eq("id", id);
      if (error) {
        if (/collab_jury/.test(error.message)) throw new HttpError(409, "Rulează întâi în Supabase migrarea 003_collab_jury.sql.");
        throw new HttpError(400, error.message);
      }
      return { ok: true };
    }

    case "recompute": {
      await recompute(cid());
      return { ok: true };
    }

    default:
      throw new HttpError(400, "Acțiune necunoscută.");
  }
}

export async function POST(req: Request) {
  return handle(async () => {
    const staff = await requireStaff(req);
    const body = (await req.json().catch(() => ({}))) as Body;
    return act(staff, body);
  });
}
