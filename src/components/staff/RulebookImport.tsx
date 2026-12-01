"use client";

import { AlertTriangle, CheckCircle2, ClipboardPaste, FileText, ListOrdered, Sparkles, Trash2, Upload, Wand2 } from "lucide-react";
import { DateInput } from "../DateInput";
import { useRef, useState, type ReactNode } from "react";
import { staffApi, staffCode } from "@/lib/client/api";
import { FORMULA_LABEL, PLACEMENT_LABEL } from "@/lib/labels";
import type { RulebookExtraction } from "@/lib/rulebook";
import type { CompetitionBundle, PlacementMode, ScoringFormula } from "@/lib/types";
import { Button, Field, Input, Modal, Notice, Segmented, Select, cx, toast } from "../ui";

type Step = "upload" | "loading" | "review";
const ACCEPT = ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";
const MAX = 10 * 1024 * 1024;
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

export function RulebookImport({ bundle, onApplied }: { bundle?: CompetitionBundle; onApplied: (competitionId: string) => void }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("upload");
  const [mode, setMode] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const [x, setX] = useState<RulebookExtraction | null>(null);
  const [docKey, setDocKey] = useState<string | null>(null);
  const [apply, setApply] = useState({ settings: true, criteria: true, thresholds: true, awards: true });
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const isNew = !bundle;

  const reset = () => {
    setStep("upload");
    setFile(null);
    setText("");
    setError("");
    setX(null);
  };
  const close = () => {
    if (step === "loading" || saving) return;
    setOpen(false);
    reset();
  };
  const pick = (f: File | undefined | null) => {
    if (!f) return;
    if (!/\.(pdf|docx|txt)$/i.test(f.name)) return setError("Format neacceptat. Folosește .pdf, .docx sau .txt.");
    if (f.size > MAX) return setError("Fișierul depășește 10 MB.");
    setError("");
    setFile(f);
  };

  const analyze = async () => {
    setError("");
    setStep("loading");
    const fd = new FormData();
    if (mode === "file" && file) fd.append("file", file);
    else fd.append("text", text);
    try {
      const res = await fetch("/api/admin/import-rulebook", { method: "POST", headers: { "x-ss-code": staffCode.get() }, body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Eroare ${res.status}`);
      const ex = data.extraction as RulebookExtraction;
      setX(ex);
      setDocKey(typeof data.docKey === "string" ? data.docKey : null);
      setApply({ settings: true, criteria: ex.criteria.length > 0, thresholds: ex.placement_thresholds.length > 0, awards: ex.special_awards.length > 0 });
      setStep("review");
    } catch (e) {
      const msg = e instanceof TypeError ? "Fără conexiune la server." : (e as Error).message;
      setError(msg);
      toast.error(msg);
      setStep("upload");
    }
  };

  const save = async () => {
    if (!x) return;
    setSaving(true);
    try {
      const comp = { ...x.competition };
      let id = bundle?.competition.id ?? "";
      if (isNew) {
        if (!comp.name?.trim()) throw new Error("Completează numele competiției.");
        const r = await staffApi<{ competition: { id: string } }>("saveCompetition", { competition: apply.settings ? comp : { name: comp.name } });
        id = r.competition.id;
      } else if (apply.settings && Object.keys(comp).length) {
        await staffApi("saveCompetition", { competition: { ...comp, id } });
      }
      if (apply.criteria) await staffApi("saveCriteria", { competitionId: id, criteria: x.criteria });
      if (apply.thresholds) await staffApi("saveThresholds", { competitionId: id, thresholds: x.placement_thresholds });
      if (apply.awards && x.special_awards.length) await staffApi("saveAwards", { competitionId: id, awards: [...(bundle?.awards ?? []), ...x.special_awards] });
      if (docKey) await staffApi("attachRulebook", { competitionId: id, docKey }).catch(() => null);
      toast.success("Regulamentul a fost aplicat în competiție");
      setOpen(false);
      reset();
      onApplied(id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const setComp = (p: Partial<RulebookExtraction["competition"]>) => x && setX({ ...x, competition: { ...x.competition, ...p } });
  const setRow = <K extends "criteria" | "placement_thresholds" | "special_awards">(k: K, i: number, p: Partial<RulebookExtraction[K][number]>) =>
    x && setX({ ...x, [k]: (x[k] as object[]).map((r, j) => (j === i ? { ...r, ...p } : r)) });
  const delRow = (k: "criteria" | "placement_thresholds" | "special_awards", i: number) => x && setX({ ...x, [k]: (x[k] as object[]).filter((_, j) => j !== i) });
  const n = (v: string) => (v === "" ? 0 : Number(v));

  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} className="border-violet-400/30 bg-violet-500/10 text-violet-100 hover:border-violet-300/50 hover:bg-violet-500/20">
        <Wand2 className="size-4 text-violet-300" /> Importă regulament (PDF / Word)
      </Button>
      <Modal open={open} onClose={close} wide title={<span className="flex items-center gap-2"><Sparkles className="size-5 text-violet-300" /> Import regulament cu AI</span>}>
        {step === "upload" && (
          <div className="flex flex-col gap-4">
            <Segmented value={mode} onChange={setMode} options={[{ value: "file", label: <span className="flex items-center gap-1.5"><Upload className="size-4" /> Fișier</span> }, { value: "text", label: <span className="flex items-center gap-1.5"><ClipboardPaste className="size-4" /> Lipește text</span> }]} />
            {mode === "file" ? (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
                className={cx("flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all", drag ? "border-violet-400 bg-violet-500/10 shadow-[0_0_40px_-12px_#7c3aed]" : "border-white/15 bg-white/[0.02] hover:border-white/30 hover:bg-white/[0.04]")}
              >
                <span className="flex size-14 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_30%_25%,rgb(167_139_250/0.5),rgb(124_58_237/0.1)_70%)] ring-1 ring-white/15">
                  {file ? <FileText className="size-7 text-white" /> : <Upload className="size-7 text-white" />}
                </span>
                {file ? (
                  <span><b className="text-white">{file.name}</b><br /><span className="text-xs text-slate-400">{(file.size / 1024 / 1024).toFixed(2)} MB · apasă pentru a schimba</span></span>
                ) : (
                  <span className="text-sm text-slate-300">Trage aici regulamentul sau <b className="text-violet-300">alege un fișier</b><br /><span className="text-xs text-slate-500">.pdf, .docx sau .txt · max 10 MB</span></span>
                )}
                <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
              </button>
            ) : (
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} placeholder="Lipește aici textul regulamentului sau al ghidului de jurizare…" className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm text-slate-100 outline-none transition focus:border-violet-400/60 focus:ring-4 focus:ring-violet-500/15" />
            )}
            {error && <Notice kind="error">{error}</Notice>}
            <p className="text-xs text-slate-500">Nimic nu se salvează automat: vei verifica și edita tot ce a extras AI-ul înainte de aplicare. La aplicare, documentul se păstrează pentru Asistentul AI.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={close}>Anulează</Button>
              <Button onClick={analyze} disabled={mode === "file" ? !file : text.trim().length < 20}><Sparkles className="size-4" /> Analizează</Button>
            </div>
          </div>
        )}

        {step === "loading" && (
          <div className="flex flex-col items-center gap-5 py-12 text-center">
            <div className="spotlight relative isolate">
              <span className="flex size-20 items-center justify-center rounded-3xl bg-[radial-gradient(circle_at_30%_25%,rgb(167_139_250/0.6),rgb(124_58_237/0.1)_70%)] ring-1 ring-white/15 shadow-[0_0_60px_-10px_#7c3aed]">
                <Wand2 className="size-9 animate-pulse text-white" />
              </span>
            </div>
            <div className="text-gradient text-lg font-semibold">Analizez regulamentul și extrag criteriile, pragurile și premiile...</div>
            <div className="h-1 w-64 overflow-hidden rounded-full bg-white/10"><div className="h-full w-1/3 animate-[progress-slide_1.4s_ease-in-out_infinite] rounded-full bg-[linear-gradient(90deg,#7c3aed,#22d3ee)]" /></div>
            <p className="text-xs text-slate-500">Poate dura până la un minut pentru documente lungi.</p>
          </div>
        )}

        {step === "review" && x && (
          <div className="flex flex-col gap-4">
            {x.warnings.length > 0 && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-sm text-amber-100">
                <div className="mb-1 flex items-center gap-2 font-semibold"><AlertTriangle className="size-4 text-amber-300" /> De verificat ({x.warnings.length})</div>
                <ul className="list-disc space-y-0.5 pl-5 text-amber-100/90">{x.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
              </div>
            )}

            <Section title={isNew ? "Setări competiție (competiție nouă)" : "Actualizează setările"} checked={apply.settings} onCheck={(v) => setApply({ ...apply, settings: v })} locked={isNew}>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nume"><Input value={x.competition.name ?? ""} onChange={(e) => setComp({ name: e.target.value })} /></Field>
                <Field label="Dată"><DateInput value={x.competition.event_date ?? ""} onChange={(v) => setComp({ event_date: v || undefined })} /></Field>
                <Field label="Locație"><Input value={x.competition.location ?? ""} onChange={(e) => setComp({ location: e.target.value || undefined })} /></Field>
                <Field label="Număr jurați"><Input type="number" min={1} max={50} value={x.competition.num_judges ?? ""} onChange={(e) => setComp({ num_judges: e.target.value ? Number(e.target.value) : undefined })} /></Field>
                <Field label="Formulă">
                  <Select value={x.competition.scoring_formula ?? ""} onChange={(e) => setComp({ scoring_formula: (e.target.value || undefined) as ScoringFormula | undefined })}>
                    <option value="">— neschimbat —</option>
                    {(Object.keys(FORMULA_LABEL) as ScoringFormula[]).map((k) => <option key={k} value={k}>{FORMULA_LABEL[k]}</option>)}
                  </Select>
                </Field>
                <Field label="Clasare">
                  <Select value={x.competition.placement_mode ?? ""} onChange={(e) => setComp({ placement_mode: (e.target.value || undefined) as PlacementMode | undefined })}>
                    <option value="">— neschimbat —</option>
                    {(Object.keys(PLACEMENT_LABEL) as PlacementMode[]).map((k) => <option key={k} value={k}>{PLACEMENT_LABEL[k]}</option>)}
                  </Select>
                </Field>
                <Field label="Prag dispersie"><Input type="number" step="0.1" value={x.competition.anomaly_spread_threshold ?? ""} onChange={(e) => setComp({ anomaly_spread_threshold: e.target.value ? Number(e.target.value) : undefined })} /></Field>
              </div>
            </Section>

            <Section title={`Înlocuiește criteriile (${x.criteria.length})`} checked={apply.criteria} onCheck={(v) => setApply({ ...apply, criteria: v })}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500"><b className="text-slate-300">Departajare</b> = ordinea în care se compară criteriile la note finale egale (1 = primul). Gol = criteriul nu contează la departajare.</p>
                <Button type="button" variant="secondary" size="sm" onClick={() => setX({ ...x, criteria: x.criteria.map((c, i) => ({ ...c, tie_break_priority: i + 1 })) })}>
                  <ListOrdered className="size-4" /> Departajare în ordinea criteriilor
                </Button>
              </div>
              {x.criteria.map((c, i) => (
                <div key={i} className="grid grid-cols-3 items-end gap-2 rounded-xl border border-white/[0.07] bg-black/20 p-3 sm:grid-cols-[2fr_1.2fr_repeat(4,minmax(0,0.75fr))_auto]">
                  <Mini label="Criteriu" className="col-span-3 sm:col-span-1"><Input value={c.name} onChange={(e) => setRow("criteria", i, { name: e.target.value })} /></Mini>
                  <Mini label="Nume scurt" className="col-span-2 sm:col-span-1"><Input value={c.short_name} onChange={(e) => setRow("criteria", i, { short_name: e.target.value })} /></Mini>
                  <Mini label="Minim"><Input type="number" value={c.min_score} onChange={(e) => setRow("criteria", i, { min_score: n(e.target.value) })} /></Mini>
                  <Mini label="Maxim"><Input type="number" value={c.max_score} onChange={(e) => setRow("criteria", i, { max_score: n(e.target.value) })} /></Mini>
                  <Mini label="Pas"><Input type="number" step="0.01" value={c.step} onChange={(e) => setRow("criteria", i, { step: n(e.target.value) })} /></Mini>
                  <Mini label="Departajare"><Input type="number" min={1} value={c.tie_break_priority ?? ""} onChange={(e) => setRow("criteria", i, { tie_break_priority: e.target.value ? Number(e.target.value) : null })} placeholder="—" /></Mini>
                  <Button size="sm" variant="ghost" className="mb-0.5 justify-self-end" onClick={() => delRow("criteria", i)} aria-label="Șterge criteriul"><Trash2 className="size-4" /></Button>
                  {(c.description || (c.scale_labels?.length ?? 0) > 0) && (
                    <div className="col-span-full space-y-1 px-1 text-xs leading-relaxed text-slate-400">
                      {c.description && <p>{c.description}</p>}
                      {c.scale_labels?.length ? <p className="text-slate-500"><b className="text-slate-400">Scală:</b> {c.scale_labels.map((s) => `${s.value} = ${s.label}`).join(" · ")}</p> : null}
                    </div>
                  )}
                </div>
              ))}
            </Section>

            <Section title={`Înlocuiește pragurile (${x.placement_thresholds.length})`} checked={apply.thresholds} onCheck={(v) => setApply({ ...apply, thresholds: v })}>
              <p className="text-xs text-slate-500">Calificativul primit după nota finală (ex.: între 23 și 25 → Locul I). Se folosesc când modul de clasare e „praguri”.</p>
              {x.placement_thresholds.map((t, i) => (
                <div key={i} className="grid grid-cols-[2fr_1fr_1fr_auto] items-end gap-2">
                  <Mini label={i === 0 ? "Calificativ" : undefined}><Input value={t.label} onChange={(e) => setRow("placement_thresholds", i, { label: e.target.value })} /></Mini>
                  <Mini label={i === 0 ? "De la (punctaj)" : undefined}><Input type="number" value={t.min_score} onChange={(e) => setRow("placement_thresholds", i, { min_score: n(e.target.value) })} /></Mini>
                  <Mini label={i === 0 ? "Până la" : undefined}><Input type="number" value={t.max_score} onChange={(e) => setRow("placement_thresholds", i, { max_score: n(e.target.value) })} /></Mini>
                  <Button size="sm" variant="ghost" className="mb-0.5" onClick={() => delRow("placement_thresholds", i)} aria-label="Șterge pragul"><Trash2 className="size-4" /></Button>
                </div>
              ))}
            </Section>

            <Section title={`${isNew ? "Adaugă" : "Adaugă la cele existente"} premiile speciale (${x.special_awards.length})`} checked={apply.awards} onCheck={(v) => setApply({ ...apply, awards: v })}>
              <p className="text-xs text-slate-500">Premiul se dă automat celor mai buni participanți care se potrivesc cu filtrele. Scrie formatul, grupa și nivelul ca în lista de participanți (mai multe valori cu virgulă; gol = toate).</p>
              {x.special_awards.map((a, i) => (
                <div key={i} className="grid grid-cols-2 items-end gap-2 rounded-xl border border-white/[0.07] bg-black/20 p-3 sm:grid-cols-[1fr_1fr_1fr_0.6fr_auto]">
                  <Mini label="Premiu" className="col-span-2 sm:col-span-3"><Input value={a.name} onChange={(e) => setRow("special_awards", i, { name: e.target.value })} /></Mini>
                  <Mini label="Valoare / trofeu" className="col-span-2"><Input value={a.prize_label} onChange={(e) => setRow("special_awards", i, { prize_label: e.target.value })} placeholder="ex.: 3.000 lei" /></Mini>
                  <Mini label="Format"><Input defaultValue={a.formats.join(", ")} onBlur={(e) => setRow("special_awards", i, { formats: list(e.target.value) })} placeholder="toate" /></Mini>
                  <Mini label="Grupă vârstă"><Input defaultValue={a.age_groups.join(", ")} onBlur={(e) => setRow("special_awards", i, { age_groups: list(e.target.value) })} placeholder="toate" /></Mini>
                  <Mini label="Nivel"><Input defaultValue={a.levels.join(", ")} onBlur={(e) => setRow("special_awards", i, { levels: list(e.target.value) })} placeholder="toate" /></Mini>
                  <Mini label="Câștigători"><Input type="number" min={1} value={a.winner_count} onChange={(e) => setRow("special_awards", i, { winner_count: Math.max(1, n(e.target.value)) })} /></Mini>
                  <Button size="sm" variant="ghost" className="mb-0.5 justify-self-end" onClick={() => delRow("special_awards", i)} aria-label="Șterge premiul"><Trash2 className="size-4" /></Button>
                </div>
              ))}
            </Section>

            <div className="sticky bottom-0 -mx-1 flex flex-wrap justify-end gap-2 border-t border-white/10 bg-panel px-1 pt-3">
              <Button variant="ghost" onClick={reset} disabled={saving}>Înapoi</Button>
              <Button variant="success" loading={saving} onClick={save} disabled={!apply.settings && !apply.criteria && !apply.thresholds && !apply.awards}>
                <CheckCircle2 className="size-4" /> Aplică în competiție
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function Section({ title, checked, onCheck, locked, children }: { title: string; checked: boolean; onCheck: (v: boolean) => void; locked?: boolean; children: ReactNode }) {
  return (
    <div className={cx("rounded-2xl border p-3 transition", checked ? "border-violet-400/30 bg-violet-500/[0.04]" : "border-white/[0.07] opacity-60")}>
      <label className="mb-3 flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-white">
        <input type="checkbox" checked={checked} disabled={locked} onChange={(e) => onCheck(e.target.checked)} className="size-4 accent-violet-500" />
        {title}
      </label>
      {checked && <div className="flex flex-col gap-2">{children}</div>}
    </div>
  );
}

function Mini({ label, className, children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <label className={cx("flex min-w-0 flex-col gap-1", className)}>
      {label && <span className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</span>}
      {children}
    </label>
  );
}
