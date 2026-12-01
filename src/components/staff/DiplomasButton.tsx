"use client";

import { Award } from "lucide-react";
import { useMemo, useState } from "react";
import { cascadeOrder, categoryKey, categoryLabel, computeAll, computeAward } from "@/lib/scoring";
import { diplomaRank, downloadCertificates, type CertificateInput } from "@/lib/client/pdf";
import type { CompetitionBundle, Entry } from "@/lib/types";
import { Button, toast } from "../ui";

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
