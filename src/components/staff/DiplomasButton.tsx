"use client";

import { Award, Building2, FileText, Package } from "lucide-react";
import { useMemo, useState } from "react";
import { cascadeOrder, categoryKey, categoryLabel, computeAll, computeAward } from "@/lib/scoring";
import { diplomaRank, downloadCertificates, downloadClubPack, downloadScoresheets, type CertificateInput } from "@/lib/client/pdf";
import type { CompetitionBundle, Entry } from "@/lib/types";
import { Button, Modal, toast } from "../ui";

function certificates(b: CompetitionBundle): CertificateInput[] {
  const c = b.competition;
  const seatNo = new Map(b.seats.map((s) => [s.id, s.seat_number]));
  const seats = b.seats.filter((s) => s.status === "approved");
  const input = (e: Entry, awardName?: string): CertificateInput => ({
    competition: c,
    criteria: b.criteria,
    seats,
    entry: e,
    scores: b.scores.filter((s) => s.entry_id === e.id).map((s) => ({ ...s, seat_number: seatNo.get(s.seat_id) ?? 0 })),
    ...diplomaRank(c, e),
    awardName,
  });
  const ranked = b.entries
    .filter((e) => e.computed_place != null && e.status !== "dns")
    .sort(
      (x, y) =>
        categoryLabel(categoryKey(x)).localeCompare(categoryLabel(categoryKey(y)), "ro", { numeric: true }) ||
        x.computed_place! - y.computed_place! ||
        (x.start_number ?? 0) - (y.start_number ?? 0),
    );
  const all = computeAll(c, b.criteria, b.thresholds, b.entries, b.scores, b.tieBreaks);
  const cascade = cascadeOrder(c, b.criteria);
  const byId = new Map(b.entries.map((e) => [e.id, e]));
  const awards = [...b.awards]
    .sort((x, y) => x.sort_order - y.sort_order)
    .flatMap((a) =>
      computeAward(a, b.entries, all.results, cascade, b.tieBreaks)
        .winners.map((id) => byId.get(id))
        .filter((e): e is Entry => !!e)
        .map((e) => input(e, a.name)),
    );
  return [...ranked.map((e) => input(e)), ...awards];
}

export function DiplomasButton({ bundle }: { bundle: CompetitionBundle }) {
  const [progress, setProgress] = useState<string | null>(null);
  const list = useMemo(() => certificates(bundle), [bundle]);
  const count = list.length;
  const go = async () => {
    setProgress(`0/${list.length}`);
    try {
      await downloadCertificates(list, bundle.competition.name, (d, t) => setProgress(`${d}/${t}`));
    } catch (e) {
      toast.error(`Diplomele nu s-au putut genera: ${(e as Error).message}`);
    } finally {
      setProgress(null);
    }
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={!count || !!progress}
      onClick={go}
      title={count ? "Un PDF cu câte o diplomă pe pagină: toți participanții notați, apoi premiile speciale" : "Apare după ce participanții sunt notați"}
    >
      <Award className="size-4" /> {progress ? `Generez ${progress}…` : `Toate diplomele (${count})`}
    </Button>
  );
}

const NO_CLUB = "Fără club";
const clubOf = (e: Entry) => e.club_name?.trim() || NO_CLUB;

/** Fișele și diplomele grupate pe club / școală, pentru printare și trimis la final, fără publicare. */
export function ClubPacksButton({ bundle }: { bundle: CompetitionBundle }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const clubs = useMemo(() => {
    const all = certificates(bundle);
    const map = new Map<string, { sheets: CertificateInput[]; diplomas: CertificateInput[] }>();
    for (const c of all) {
      const k = clubOf(c.entry);
      if (!map.has(k)) map.set(k, { sheets: [], diplomas: [] });
      const g = map.get(k)!;
      g.diplomas.push(c);
      if (!c.awardName) g.sheets.push(c);
    }
    return [...map.entries()].sort(([a], [b]) => (a === NO_CLUB ? 1 : b === NO_CLUB ? -1 : a.localeCompare(b, "ro")));
  }, [bundle]);
  const sheetsAll = useMemo(() => clubs.flatMap(([, g]) => g.sheets), [clubs]);
  const name = bundle.competition.name;
  const run = async (key: string, f: (p: (d: number, t: number) => void) => Promise<void>) => {
    setBusy(`${key}:0`);
    try {
      await f((d, t) => setBusy(`${key}:${d}/${t}`));
    } catch (e) {
      toast.error(`PDF-ul nu s-a putut genera: ${(e as Error).message}`);
    } finally {
      setBusy(null);
    }
  };
  const label = (key: string, text: string) => (busy?.startsWith(`${key}:`) ? `Generez ${busy.split(":")[1]}…` : text);
  return (
    <>
      <Button variant="secondary" size="sm" disabled={!sheetsAll.length} onClick={() => setOpen(true)} title={sheetsAll.length ? "Fișe de notare și diplome pe fiecare club, fără să fie publice" : "Apare după ce participanții sunt notați"}>
        <Building2 className="size-4" /> Pe cluburi ({clubs.length})
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Fișe și diplome pe cluburi" wide>
        <p className="mb-3 text-sm text-slate-400">Fiecare club primește doar diplomele și fișele dansurilor lui. „Pachet club” le pune pe toate într-un singur PDF: diploma, apoi fișa tehnică, pentru fiecare dans. Merg și dacă rezultatele nu sunt publicate; publicul nu le vede.</p>
        <div className="mb-3">
          <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => run("all", (p) => downloadScoresheets(sheetsAll, name, p))}>
            <FileText className="size-4" /> {label("all", `Toate fișele (${sheetsAll.length})`)}
          </Button>
        </div>
        <ul className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto pr-1">
          {clubs.map(([club, g]) => (
            <li key={club} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/[0.06]">
              <Building2 className="size-4 shrink-0 text-slate-500" />
              <span className="min-w-0 flex-1 font-semibold text-slate-100">{club}</span>
              <Button size="sm" disabled={!!busy} onClick={() => run(`p-${club}`, (p) => downloadClubPack(g.diplomas, `${name} ${club}`, p))} title="Un singur PDF: diploma și fișa tehnică pentru fiecare dans al clubului">
                <Package className="size-4" /> {label(`p-${club}`, "Pachet club")}
              </Button>
              <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => run(`s-${club}`, (p) => downloadScoresheets(g.sheets, `${name} ${club}`, p))}>
                <FileText className="size-4" /> {label(`s-${club}`, `Fișe (${g.sheets.length})`)}
              </Button>
              <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => run(`d-${club}`, (p) => downloadCertificates(g.diplomas, `${name} ${club}`, p))}>
                <Award className="size-4" /> {label(`d-${club}`, `Diplome (${g.diplomas.length})`)}
              </Button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
