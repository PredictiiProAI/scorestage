"use client";

import { Save } from "lucide-react";
import { useState } from "react";
import { DateInput } from "../DateInput";
import { LogoField } from "./LogoField";
import { staffApi } from "@/lib/client/api";
import { COMPETITION_STATUS_LABEL, FORMULA_LABEL, PLACEMENT_LABEL } from "@/lib/labels";
import type { Competition, Criterion, PlacementMode, ScoringFormula } from "@/lib/types";
import { Button, Field, Input, Notice, Segmented, Select, toast } from "../ui";

export function CompetitionForm({ initial, criteria = [], onSaved }: { initial?: Competition; criteria?: Criterion[]; onSaved: (id: string) => void }) {
  const [f, setF] = useState({
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    event_date: initial?.event_date ?? "",
    location: initial?.location ?? "",
    logo_url: initial?.logo_url ?? "",
    accent_color: initial?.accent_color ?? "#7c3aed",
    organizer_code: initial?.organizer_code ?? "",
    judge_join_code: initial?.judge_join_code ?? "",
    num_judges: String(initial?.num_judges ?? 3),
    scoring_formula: (initial?.scoring_formula ?? "average") as ScoringFormula,
    placement_mode: (initial?.placement_mode ?? "strict_rank") as PlacementMode,
    anomaly_spread_threshold: String(initial?.anomaly_spread_threshold ?? 2),
    status: initial?.status ?? "draft",
    tie_break_order: initial?.tie_break_order ?? [],
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await staffApi<{ competition: { id: string } }>("saveCompetition", { competition: { ...f, id: initial?.id } });
      toast.success("Competiția a fost salvată");
      onSaved(r.competition.id);
    } catch (e) {
      setError((e as Error).message);
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const moveTb = (id: string, dir: -1 | 1) => {
    const arr = [...f.tie_break_order];
    const i = arr.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setF({ ...f, tie_break_order: arr });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <Field label="Nume competiție *"><Input value={f.name} onChange={set("name")} placeholder="Ex.: Cupa Națională de Dans 2026" /></Field>
        <Field label="Slug (adresă publică)" hint="Gol = generat din nume"><Input value={f.slug} onChange={set("slug")} placeholder="cupa-nationala-2026" /></Field>
        <Field label="Data"><DateInput value={f.event_date ?? ""} onChange={(v) => setF({ ...f, event_date: v })} /></Field>
        <Field label="Locație"><Input value={f.location ?? ""} onChange={set("location")} /></Field>
        <Field label="Logo competiție / organizator" hint="PNG, JPG sau WEBP. Apare pe pagina publică și pe ecranul TV."><LogoField competitionId={initial?.id} value={f.logo_url ?? ""} onChange={(v) => setF((p) => ({ ...p, logo_url: v }))} /></Field>
        <Field label="Culoare accent">
          <div className="flex gap-2"><input type="color" value={f.accent_color} onChange={set("accent_color")} className="h-10 w-14 cursor-pointer rounded-xl border border-white/10 bg-transparent" /><Input value={f.accent_color} onChange={set("accent_color")} /></div>
        </Field>
        <Field label="Cod organizator" hint="Acces la /admin și /desk doar pentru această competiție. Gol = generat"><Input value={f.organizer_code} onChange={set("organizer_code")} /></Field>
        <Field label="Cod juriu" hint="Codul introdus de jurați pe tabletă. Gol = generat"><Input value={f.judge_join_code} onChange={set("judge_join_code")} className="uppercase" /></Field>
        <Field label="Număr jurați"><Input type="number" min={1} max={50} value={f.num_judges} onChange={set("num_judges")} /></Field>
        <Field label="Formulă de calcul">
          <Segmented size="sm" value={f.scoring_formula} onChange={(v) => setF({ ...f, scoring_formula: v })} options={(Object.keys(FORMULA_LABEL) as ScoringFormula[]).map((k) => ({ value: k, label: FORMULA_LABEL[k] }))} />
        </Field>
        <Field label="Mod de clasare">
          <Select value={f.placement_mode} onChange={set("placement_mode")}>
            {(Object.keys(PLACEMENT_LABEL) as PlacementMode[]).map((k) => <option key={k} value={k}>{PLACEMENT_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="Prag alertă dispersie" hint="Diferența maximă între totalurile jurați înainte de alertă (0 = dezactivat)">
          <Input inputMode="decimal" value={f.anomaly_spread_threshold} onChange={set("anomaly_spread_threshold")} />
        </Field>
        <Field label="Status">
          <Segmented size="sm" value={f.status} onChange={(v) => setF({ ...f, status: v })} tone={(v) => (v === "live" ? "bg-rose-500/80" : v === "completed" ? "bg-sky-600" : undefined)} options={(["draft", "live", "completed"] as const).map((k) => ({ value: k, label: COMPETITION_STATUS_LABEL[k] }))} />
        </Field>
      </div>
      {initial && criteria.length > 0 && (
        <Field label="Ordine departajare pe criterii" hint="La egalitate de punctaj final, se compară mediile pe aceste criterii, în ordine. Nebifat = criteriile cu prioritate setată în tabul Criterii.">
          <div className="flex flex-col gap-1">
            {[...f.tie_break_order.filter((id) => criteria.some((c) => c.id === id)), ...criteria.filter((c) => !f.tie_break_order.includes(c.id)).map((c) => c.id)].map((id) => {
              const c = criteria.find((x) => x.id === id)!;
              const on = f.tie_break_order.includes(id);
              return (
                <div key={id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={on} onChange={() => setF({ ...f, tie_break_order: on ? f.tie_break_order.filter((x) => x !== id) : [...f.tie_break_order, id] })} className="size-5" />
                  <span className="flex-1">{on ? `${f.tie_break_order.indexOf(id) + 1}. ` : ""}{c.name}</span>
                  {on && <><Button size="sm" variant="ghost" onClick={() => moveTb(id, -1)}>↑</Button><Button size="sm" variant="ghost" onClick={() => moveTb(id, 1)}>↓</Button></>}
                </div>
              );
            })}
          </div>
        </Field>
      )}
      {error && <Notice kind="error">{error}</Notice>}
      <div><Button loading={busy} onClick={save}><Save className="size-4" /> Salvează</Button></div>
    </div>
  );
}
