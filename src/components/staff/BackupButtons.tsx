"use client";

import { FileSpreadsheet, Printer, UserRound, Users } from "lucide-react";
import { useState } from "react";
import { downloadPaperSheets } from "@/lib/client/pdf";
import { ENTRY_STATUS_LABEL } from "@/lib/labels";
import { categoryKey, categoryLabel, computeAll, computeAward, cascadeOrder } from "@/lib/scoring";
import type { CompetitionBundle } from "@/lib/types";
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
      <Modal open={paper} onClose={() => setPaper(false)} title="Fișe de jurizare pe hârtie">
        <p className="mb-3 text-sm text-slate-400">
          Fișe goale cu toate dansurile, în ordinea de intrare. Juratul le completează cu pixul dacă tableta sau internetul nu merg, iar tu introduci notele cu „Notă de rezervă”.
        </p>
        <div className="flex flex-col gap-2">
          <Button variant="secondary" disabled={!!busy} loading={busy === "p-all"} onClick={() => go("p-all", () => downloadPaperSheets(bundle.competition, bundle.criteria, seats, bundle.entries))}>
            <Users className="size-4" /> Toți jurații ({seats.length}) · un singur PDF
          </Button>
          {seats.map((s) => (
            <Button key={s.id} variant="secondary" disabled={!!busy} loading={busy === `p-${s.id}`} onClick={() => go(`p-${s.id}`, () => downloadPaperSheets(bundle.competition, bundle.criteria, [s], bundle.entries))}>
              <UserRound className="size-4" /> Jurat {s.seat_number}{s.judge_name ? ` · ${s.judge_name}` : ""}
            </Button>
          ))}
        </div>
      </Modal>
    </>
  );
}
