"use client";

import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import type { CompetitionBundle, Criterion, ScaleLabel } from "@/lib/types";
import { Button, Card, Field, Input, Notice, Textarea } from "../ui";

type Run = (a: string, b?: Record<string, unknown>, k?: string) => Promise<unknown>;
type Props = { bundle: CompetitionBundle; run: Run; busy: string | null };

function move<T>(arr: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const a = [...arr];
  [a[i], a[j]] = [a[j], a[i]];
  return a;
}

const fmtScale = (s: ScaleLabel[]) => s.map((l) => `${l.value}=${l.label}`).join("\n");
const parseScale = (t: string): ScaleLabel[] =>
  t.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [v, ...rest] = l.split("=");
    return { value: parseFloat(v.replace(",", ".")), label: rest.join("=").trim() };
  }).filter((l) => Number.isFinite(l.value) && l.label);
const fmtHints = (h: Record<string, string>) => Object.entries(h).map(([k, v]) => `${k}: ${v}`).join("\n");
const parseHints = (t: string) =>
  Object.fromEntries(t.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.indexOf(":");
    return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ["*", l];
  }));

type CritDraft = Omit<Criterion, "id" | "competition_id" | "scale_labels" | "context_hints" | "min_score" | "max_score" | "step" | "tie_break_priority"> & {
  id?: string; scale: string; hints: string; min_score: string; max_score: string; step: string; tie_break_priority: string;
};

export function CriteriaEditor({ bundle, run, busy }: Props) {
  const [rows, setRows] = useState<CritDraft[]>(() =>
    bundle.criteria.map((c) => ({
      ...c, scale: fmtScale(c.scale_labels ?? []), hints: fmtHints(c.context_hints ?? {}),
      min_score: String(c.min_score), max_score: String(c.max_score), step: String(c.step), tie_break_priority: c.tie_break_priority == null ? "" : String(c.tie_break_priority),
    })),
  );
  const [ok, setOk] = useState(false);
  const formats = useMemo(() => [...new Set(bundle.entries.map((e) => e.format).filter(Boolean))], [bundle.entries]);
  const upd = (i: number, p: Partial<CritDraft>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const save = async () => {
    setOk(false);
    const r = await run("saveCriteria", {
      criteria: rows.map((r) => ({
        id: r.id, name: r.name, short_name: r.short_name, description: r.description,
        min_score: r.min_score, max_score: r.max_score, step: r.step, tie_break_priority: r.tie_break_priority,
        scale_labels: parseScale(r.scale), context_hints: parseHints(r.hints),
      })),
    });
    if (r) setOk(true);
  };
  return (
    <Card
      title="Criterii și scale de notare"
      actions={<Button size="sm" variant="secondary" onClick={() => setRows([...rows, { name: "", short_name: "", description: "", scale: "", hints: "", min_score: "0", max_score: "10", step: "0.5", tie_break_priority: "", sort_order: rows.length }])}><Plus className="size-4" /> Criteriu</Button>}
    >
      <p className="mb-3 text-sm text-slate-400">Definește oricâte criterii (ex.: Tehnică, Coregrafie, Execuție, Artistic). Fiecare are propria scală, pas de notare, etichete și indicii pe format.</p>
      {bundle.scores.length > 0 && <Notice kind="warning">Există deja note. Ștergerea unui criteriu elimină valorile lui din calcul.</Notice>}
      <div className="flex flex-col gap-3">
        {rows.map((r, i) => (
          <div key={r.id ?? `new-${i}`} className="rounded-lg border border-white/[0.07] p-3">
            <div className="grid gap-2 md:grid-cols-6">
              <Field label="Nume *" className="md:col-span-2"><Input value={r.name} onChange={(e) => upd(i, { name: e.target.value })} /></Field>
              <Field label="Abreviere"><Input value={r.short_name ?? ""} onChange={(e) => upd(i, { short_name: e.target.value })} /></Field>
              <Field label="Min"><Input inputMode="decimal" value={r.min_score} onChange={(e) => upd(i, { min_score: e.target.value })} /></Field>
              <Field label="Max"><Input inputMode="decimal" value={r.max_score} onChange={(e) => upd(i, { max_score: e.target.value })} /></Field>
              <Field label="Pas"><Input inputMode="decimal" value={r.step} onChange={(e) => upd(i, { step: e.target.value })} /></Field>
              <Field label="Descriere" className="md:col-span-3"><Input value={r.description ?? ""} onChange={(e) => upd(i, { description: e.target.value })} /></Field>
              <Field label="Prioritate departajare" hint="1 = primul comparat; gol = nu"><Input inputMode="numeric" value={r.tie_break_priority} onChange={(e) => upd(i, { tie_break_priority: e.target.value })} /></Field>
              <Field label="Etichete scală" hint="Un rând: valoare=etichetă" className="md:col-span-1"><Textarea rows={3} value={r.scale} placeholder={"5=Bine\n8=Foarte bine"} onChange={(e) => upd(i, { scale: e.target.value })} /></Field>
              <Field label="Indicii pe format" hint={`format: text${formats.length ? ` (ex.: ${formats.slice(0, 3).join(", ")})` : ""}; * = toate`} className="md:col-span-2">
                <Textarea rows={3} value={r.hints} placeholder={"Solo: Atenție la izolări\n*: Sincronizare"} onChange={(e) => upd(i, { hints: e.target.value })} />
              </Field>
            </div>
            <div className="mt-2 flex justify-end gap-1">
              <Button size="sm" variant="ghost" onClick={() => setRows(move(rows, i, -1))}><ArrowUp className="size-4" /></Button>
              <Button size="sm" variant="ghost" onClick={() => setRows(move(rows, i, 1))}><ArrowDown className="size-4" /></Button>
              <Button size="sm" variant="ghost" className="text-rose-400" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 className="size-4" /> Elimină</Button>
            </div>
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-slate-500">Niciun criteriu. Adaugă cel puțin unul.</p>}
      </div>
      {ok && <div className="mt-3"><Notice kind="success">Criterii salvate.</Notice></div>}
      <div className="mt-3"><Button loading={busy === "saveCriteria"} onClick={save}><Save className="size-4" /> Salvează criteriile</Button></div>
    </Card>
  );
}

export function ThresholdsEditor({ bundle, run, busy }: Props) {
  const [rows, setRows] = useState(() => bundle.thresholds.map((t) => ({ id: t.id as string | undefined, label: t.label, min_score: String(t.min_score), max_score: String(t.max_score) })));
  const [ok, setOk] = useState(false);
  const mode = bundle.competition.placement_mode;
  return (
    <Card
      title="Praguri de clasare (calificative)"
      actions={<Button size="sm" variant="secondary" onClick={() => setRows([...rows, { id: undefined, label: "", min_score: "", max_score: "" }])}><Plus className="size-4" /> Prag</Button>}
    >
      <Notice kind="info">
        Mod curent: <b>{mode === "thresholds" ? "Praguri" : "Clasament strict (locul 1, 2, 3…)"}</b>. Schimbă modul în Setări. În modul „Praguri”, fiecare participant primește eticheta intervalului în care se încadrează nota finală (ex.: Aur 9–10, Argint 8–8,99); clasamentul pe locuri rămâne vizibil.
      </Notice>
      <div className="mt-3 flex flex-col gap-2">
        {rows.map((r, i) => (
          <div key={r.id ?? `n${i}`} className="grid grid-cols-[1fr_6rem_6rem_auto] items-end gap-2">
            <Field label="Etichetă"><Input value={r.label} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Ex.: Aur" /></Field>
            <Field label="De la"><Input inputMode="decimal" value={r.min_score} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, min_score: e.target.value } : x)))} /></Field>
            <Field label="Până la"><Input inputMode="decimal" value={r.max_score} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, max_score: e.target.value } : x)))} /></Field>
            <Button variant="ghost" className="text-rose-400" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
          </div>
        ))}
      </div>
      {ok && <div className="mt-3"><Notice kind="success">Praguri salvate.</Notice></div>}
      <div className="mt-3"><Button loading={busy === "saveThresholds"} onClick={async () => { setOk(false); if (await run("saveThresholds", { thresholds: rows })) setOk(true); }}><Save className="size-4" /> Salvează pragurile</Button></div>
    </Card>
  );
}

export function AwardsEditor({ bundle, run, busy }: Props) {
  const [rows, setRows] = useState(() =>
    bundle.awards.map((a) => ({ id: a.id as string | undefined, name: a.name, prize_label: a.prize_label ?? "", formats: a.formats.join(", "), age_groups: a.age_groups.join(", "), levels: a.levels.join(", "), winner_count: String(a.winner_count), is_published: a.is_published })),
  );
  const [ok, setOk] = useState(false);
  const opts = useMemo(() => {
    const u = (k: "format" | "age_group" | "level") => [...new Set(bundle.entries.map((e) => e[k]).filter(Boolean))].join(", ");
    return { formats: u("format"), age_groups: u("age_group"), levels: u("level") };
  }, [bundle.entries]);
  const upd = (i: number, p: Partial<(typeof rows)[number]>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return (
    <Card
      title="Premii speciale"
      actions={<Button size="sm" variant="secondary" onClick={() => setRows([...rows, { id: undefined, name: "", prize_label: "", formats: "", age_groups: "", levels: "", winner_count: "1", is_published: false }])}><Plus className="size-4" /> Premiu</Button>}
    >
      <p className="mb-3 text-sm text-slate-400">Premii transversale (ex.: Marele Premiu, Cel mai bun solo). Câștigătorii sunt cei cu nota finală cea mai mare dintre participanții eligibili. Filtre goale = toți participanții.</p>
      <div className="flex flex-col gap-3">
        {rows.map((r, i) => (
          <div key={r.id ?? `n${i}`} className="rounded-lg border border-white/[0.07] p-3">
            <div className="grid gap-2 md:grid-cols-4">
              <Field label="Nume premiu *" className="md:col-span-2"><Input value={r.name} onChange={(e) => upd(i, { name: e.target.value })} /></Field>
              <Field label="Premiu / trofeu (doar intern)"><Input value={r.prize_label} onChange={(e) => upd(i, { prize_label: e.target.value })} placeholder="Ex.: Trofeu + 500 lei" /></Field>
              <Field label="Nr. câștigători"><Input type="number" min={1} value={r.winner_count} onChange={(e) => upd(i, { winner_count: e.target.value })} /></Field>
              <Field label="Formate eligibile" hint={opts.formats ? `Existente: ${opts.formats}` : "Separate prin virgulă"}><Input value={r.formats} onChange={(e) => upd(i, { formats: e.target.value })} /></Field>
              <Field label="Grupe de vârstă" hint={opts.age_groups ? `Existente: ${opts.age_groups}` : undefined}><Input value={r.age_groups} onChange={(e) => upd(i, { age_groups: e.target.value })} /></Field>
              <Field label="Niveluri" hint={opts.levels ? `Existente: ${opts.levels}` : undefined}><Input value={r.levels} onChange={(e) => upd(i, { levels: e.target.value })} /></Field>
              <div className="flex items-end justify-end gap-1">
                <Button size="sm" variant="ghost" onClick={() => setRows(move(rows, i, -1))}><ArrowUp className="size-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => setRows(move(rows, i, 1))}><ArrowDown className="size-4" /></Button>
                <Button size="sm" variant="ghost" className="text-rose-400" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {ok && <div className="mt-3"><Notice kind="success">Premii salvate.</Notice></div>}
      <div className="mt-3"><Button loading={busy === "saveAwards"} onClick={async () => { setOk(false); if (await run("saveAwards", { awards: rows })) setOk(true); }}><Save className="size-4" /> Salvează premiile</Button></div>
    </Card>
  );
}
