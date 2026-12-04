"use client";

import { FileSpreadsheet, Printer, UserRound, Users } from "lucide-react";
import { useState } from "react";
import { downloadPaperSheets } from "@/lib/client/pdf";
import { ENTRY_STATUS_LABEL } from "@/lib/labels";
import { categoryKey, categoryLabel, computeAll, computeAward, cascadeOrder } from "@/lib/scoring";
import type { CompetitionBundle, JudgeSeat } from "@/lib/types";
import { Button, Modal, toast } from "../ui";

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
      </Modal>
    </>
  );
}
