"use client";

import { FileSpreadsheet, Printer, Upload, UserRound, Users } from "lucide-react";
import { useState } from "react";
import { staffApi } from "@/lib/client/api";
import { downloadPaperSheets } from "@/lib/client/pdf";
import { ENTRY_STATUS_LABEL } from "@/lib/labels";
import { categoryKey, categoryLabel, computeAll, computeAward, cascadeOrder } from "@/lib/scoring";
import type { CompetitionBundle, JudgeSeat } from "@/lib/types";
import { Button, Modal, Notice, confirmDialog, toast } from "../ui";

const stamp = () => new Date().toLocaleString("sv-SE", { timeZone: "Europe/Bucharest" }).slice(0, 16).replace(" ", "_").replace(":", "-");

/** Copie locală a tuturor notelor și rezultatelor, pentru cazul în care platforma nu e accesibilă. */
async function exportBackup(b: CompetitionBundle) {
  const XLSX = await import("xlsx");
  const c = b.competition;
  const crit = [...b.criteria].sort((x, y) => x.sort_order - y.sort_order);
  const all = computeAll(c, b.criteria, b.thresholds, b.entries, b.scores, b.tieBreaks);
  const row = new Map(all.rows.map((r) => [r.id, r]));
  const byId = new Map(b.entries.map((e) => [e.id, e]));
  const seat = new Map(b.seats.map((s) => [s.id, s]));
  const order = [...b.entries].sort((x, y) => x.run_order - y.run_order);
  const base = (e: (typeof order)[number]) => ({
    "Nr.": e.start_number ?? "",
    Dans: e.entry_name,
    Sportivi: e.participants.join(", "),
    Club: e.club_name ?? "",
    Antrenor: e.coach_name ?? "",
    Categorie: categoryLabel(categoryKey(e)),
  });
  const results = order.map((e) => {
    const r = row.get(e.id);
    const res = all.results.get(e.id);
    return {
      "Ordine": e.run_order,
      ...base(e),
      Status: ENTRY_STATUS_LABEL[e.status] ?? e.status,
      "Note primite": res?.count ?? 0,
      "Notă finală": r?.final_score ?? "",
      Loc: r?.computed_place ?? "",
      Calificativ: r?.placement_label ?? "",
    };
  });
  const scores = [...b.scores]
    .sort((x, y) => (byId.get(x.entry_id)?.run_order ?? 0) - (byId.get(y.entry_id)?.run_order ?? 0) || (seat.get(x.seat_id)?.seat_number ?? 0) - (seat.get(y.seat_id)?.seat_number ?? 0))
    .map((s) => {
      const e = byId.get(s.entry_id);
      const j = seat.get(s.seat_id);
      return {
        "Nr.": e?.start_number ?? "",
        Dans: e?.entry_name ?? "",
        Categorie: e ? categoryLabel(categoryKey(e)) : "",
        Jurat: j ? `J${j.seat_number}${j.judge_name ? ` ${j.judge_name}` : ""}` : "",
        ...Object.fromEntries(crit.map((cr) => [cr.name, s.criteria_scores[cr.id] ?? ""])),
        Penalizări: s.penalties,
        Total: s.total_score,
        "Introdusă de masă": s.entered_by_desk ? "da" : "",
        "Trimisă la": new Date(s.submitted_at).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest" }),
      };
    });
  const cascade = cascadeOrder(c, b.criteria);
  const awards = [...b.awards]
    .sort((x, y) => x.sort_order - y.sort_order)
    .flatMap((a) => {
      const w = computeAward(a, b.entries, all.results, cascade, b.tieBreaks).winners.map((id) => byId.get(id)).filter((e) => !!e);
      return w.length ? w.map((e) => ({ Premiu: a.name, "Premiu (intern)": a.prize_label ?? "", ...base(e), "Notă finală": row.get(e.id)?.final_score ?? "" })) : [{ Premiu: a.name, "Premiu (intern)": a.prize_label ?? "" }];
    });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(results), "Rezultate");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(scores.length ? scores : [{ Info: "Nicio notă încă" }]), "Note jurați");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(awards.length ? awards : [{ Info: "Niciun premiu special" }]), "Premii speciale");
  XLSX.writeFile(wb, `backup-${c.slug}-${stamp()}.xlsx`);
}

/** Fișă de jurizare în Excel: o foaie pentru fiecare jurat, totalul se calculează singur. */
export async function exportJudgeSheets(b: CompetitionBundle, seats: JudgeSeat[]) {
  const XLSX = await import("xlsx");
  const c = b.competition;
  const crit = [...b.criteria].sort((x, y) => x.sort_order - y.sort_order);
  const list = [...b.entries].sort((x, y) => x.run_order - y.run_order);
  const col = (i: number) => XLSX.utils.encode_col(i);
  const first = 4;
  const pen = first + crit.length;
  const wb = XLSX.utils.book_new();
  for (const s of seats) {
    const head = ["Nr.", "Dans", "Categorie", "Club", ...crit.map((cr) => `${cr.short_name || cr.name} (${cr.min_score}–${cr.max_score})`), "Penalizări", "Total", "ID intern (nu modifica)"];
    const rows: (string | number | null)[][] = [
      [`${c.name} · Fișă de jurizare · Jurat ${s.seat_number}${s.judge_name ? `: ${s.judge_name}` : ""}`],
      [`Completează notele pe fiecare criteriu, în limitele din antet. Totalul se calculează singur.`],
      head,
      ...list.map((e) => [e.start_number ?? null, e.entry_name, categoryLabel(categoryKey(e)), e.club_name ?? "", ...crit.map(() => null), null, null, e.id]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(rows);
    list.forEach((_, i) => {
      const r = i + 4;
      const sum = `SUM(${col(first)}${r}:${col(pen - 1)}${r})`;
      ws[`${col(pen + 1)}${r}`] = { t: "n", f: `IF(COUNT(${col(first)}${r}:${col(pen - 1)}${r})=0,"",${sum}-N(${col(pen)}${r}))` };
    });
    ws["!cols"] = [{ wch: 6 }, { wch: 32 }, { wch: 28 }, { wch: 24 }, ...crit.map(() => ({ wch: 14 })), { wch: 11 }, { wch: 9 }, { wch: 38, hidden: true }];
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: head.length - 2 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: head.length - 2 } }];
    ws["!freeze"] = { xSplit: 2, ySplit: 3 };
    XLSX.utils.book_append_sheet(wb, ws, `Jurat ${s.seat_number}`);
  }
  const suffix = seats.length === 1 ? `-jurat-${seats[0].seat_number}` : "";
  XLSX.writeFile(wb, `fisa-jurizare-${c.slug}${suffix}.xlsx`);
}

interface ImportItem {
  entryId: string;
  seatId: string;
  criteria_scores: Record<string, number>;
  penalties: number;
}

/** Citește fișele Excel completate de jurați. Rândurile goale sunt ignorate; cele incomplete sau în afara scalei sunt raportate. */
async function parseJudgeSheets(b: CompetitionBundle, file: File) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer());
  const crit = [...b.criteria].sort((x, y) => x.sort_order - y.sort_order);
  const entries = new Map(b.entries.map((e) => [e.id, e]));
  const seatByNo = new Map(b.seats.map((s) => [s.seat_number, s]));
  const have = new Set(b.scores.map((x) => `${x.entry_id}|${x.seat_id}`));
  const items: ImportItem[] = [];
  const errors: string[] = [];
  let existing = 0;
  const num = (v: unknown) => (v == null || v === "" ? null : parseFloat(String(v).replace(",", ".")));
  for (const name of wb.SheetNames) {
    const no = Number(/^Jurat\s+(\d+)$/i.exec(name.trim())?.[1]);
    const seat = seatByNo.get(no);
    if (!seat) {
      errors.push(`Foaia „${name}” nu corespunde niciunui loc de jurat.`);
      continue;
    }
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: null, raw: true });
    const idCol = 4 + crit.length + 2;
    if ((rows[2]?.length ?? 0) < idCol + 1) {
      errors.push(`Foaia „${name}” nu are formatul fișei ScoreStage. Descarcă din nou fișa Excel.`);
      continue;
    }
    for (const row of rows.slice(3)) {
      const e = entries.get(String(row[idCol] ?? ""));
      if (!e) continue;
      const vals = crit.map((_, i) => num(row[4 + i]));
      const pen = num(row[4 + crit.length]);
      if (vals.every((v) => v == null) && !pen) continue;
      const label = `Jurat ${no}, #${e.start_number ?? "—"} ${e.entry_name}`;
      const bad = crit.findIndex((c, i) => vals[i] == null || !Number.isFinite(vals[i]!) || vals[i]! < c.min_score || vals[i]! > c.max_score);
      if (bad >= 0) {
        const c = crit[bad];
        errors.push(`${label}: ${vals[bad] == null ? "lipsește nota" : "notă în afara scalei"} la „${c.short_name || c.name}” (${c.min_score}–${c.max_score}).`);
        continue;
      }
      if (pen != null && (!Number.isFinite(pen) || pen < 0)) {
        errors.push(`${label}: penalizare invalidă.`);
        continue;
      }
      if (have.has(`${e.id}|${seat.id}`)) {
        existing++;
        continue;
      }
      items.push({ entryId: e.id, seatId: seat.id, criteria_scores: Object.fromEntries(crit.map((c, i) => [c.id, vals[i]!])), penalties: pen ?? 0 });
    }
  }
  return { items, errors, existing };
}

function ImportScores({ bundle }: { bundle: CompetitionBundle }) {
  const [res, setRes] = useState<Awaited<ReturnType<typeof parseJudgeSheets>> | null>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (f?: File) => {
    if (!f) return;
    try {
      setRes(await parseJudgeSheets(bundle, f));
    } catch (e) {
      toast.error(`Nu pot citi fișierul: ${(e as Error).message}`);
    }
  };
  const save = async () => {
    if (!res?.items.length) return;
    if (!(await confirmDialog(`Adaug ${res.items.length} note în platformă, ca note de rezervă. Notele trimise deja de pe tablete nu se modifică. Înainte se salvează o copie de siguranță.`, { title: "Importezi notele?", confirmLabel: "Importă" }))) return;
    setBusy(true);
    try {
      const r = await staffApi<{ added: number; skipped: number }>("importScores", { competitionId: bundle.competition.id, items: res.items });
      toast.success(`${r.added} note importate`);
      setRes(null);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 border-t border-white/[0.07] pt-4">
      <div className="mb-1 text-sm font-semibold">Importă notele din Excel</div>
      <p className="mb-2 text-xs text-slate-400">Încarci fișa Excel completată de jurat. Rândurile goale sunt ignorate, iar notele deja trimise de pe tabletă nu se modifică.</p>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2 text-sm font-medium ring-1 ring-white/10 transition hover:bg-white/10">
        <Upload className="size-4" /> Alege fișierul Excel
        <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {res && (
        <div className="mt-3 flex flex-col gap-2">
          <Notice kind={res.items.length ? "success" : "info"}>
            {res.items.length} note noi de importat{res.existing ? ` · ${res.existing} există deja în platformă` : ""}{res.errors.length ? ` · ${res.errors.length} rânduri cu probleme` : ""}
          </Notice>
          {res.errors.length > 0 && (
            <ul className="max-h-40 overflow-y-auto rounded-xl bg-rose-500/10 p-2 text-xs text-rose-300 ring-1 ring-rose-400/20">
              {res.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}
          <Button disabled={!res.items.length} loading={busy} onClick={save}><Upload className="size-4" /> Importă {res.items.length} note</Button>
        </div>
      )}
    </div>
  );
}

export function BackupButtons({ bundle }: { bundle: CompetitionBundle }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [paper, setPaper] = useState(false);
  const go = async (k: string, f: () => Promise<void>) => {
    setBusy(k);
    try {
      await f();
    } catch (e) {
      toast.error(`Fișierul nu s-a putut genera: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };
  const seats = [...bundle.seats].sort((a, b) => a.seat_number - b.seat_number);
  return (
    <>
      <Button variant="secondary" size="sm" loading={busy === "x"} onClick={() => go("x", () => exportBackup(bundle))} title="Descarcă toate notele, mediile și locurile în Excel (copie de siguranță)">
        <FileSpreadsheet className="size-4" /> Backup Excel
      </Button>
      <Button variant="secondary" size="sm" onClick={() => setPaper(true)} title="Fișe goale de jurizare pe hârtie, pentru toți jurații sau pentru fiecare jurat separat">
        <Printer className="size-4" /> Fișe pe hârtie
      </Button>
      <Modal open={paper} onClose={() => setPaper(false)} title="Fișe de jurizare de rezervă">
        <p className="mb-3 text-sm text-slate-400">
          Fișe goale cu toate dansurile, în ordinea de intrare, pentru cazul în care tableta sau internetul nu merg. PDF-ul se tipărește și se completează cu pixul, iar Excelul se completează pe calculator.
        </p>
        <ul className="flex flex-col gap-2">
          {[{ key: "all", label: `Toți jurații (${seats.length})`, list: seats, Icon: Users }, ...seats.map((s) => ({ key: s.id, label: `Jurat ${s.seat_number}${s.judge_name ? ` · ${s.judge_name}` : ""}`, list: [s], Icon: UserRound }))].map(({ key, label, list, Icon }) => (
            <li key={key} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] p-2.5 ring-1 ring-white/[0.06]">
              <Icon className="size-4 shrink-0 text-slate-500" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{label}</span>
              <Button size="sm" variant="secondary" disabled={!!busy} loading={busy === `p-${key}`} onClick={() => go(`p-${key}`, () => downloadPaperSheets(bundle.competition, bundle.criteria, list, bundle.entries))} title="De tipărit și completat cu pixul">
                <Printer className="size-4" /> PDF
              </Button>
              <Button size="sm" variant="secondary" disabled={!!busy} loading={busy === `x-${key}`} onClick={() => go(`x-${key}`, () => exportJudgeSheets(bundle, list))} title="De completat pe calculator">
                <FileSpreadsheet className="size-4" /> Excel
              </Button>
            </li>
          ))}
        </ul>
        <ImportScores bundle={bundle} />
      </Modal>
    </>
  );
}
