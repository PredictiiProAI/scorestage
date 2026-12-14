"use client";

import { ArrowLeft, Lock, Minus, Plus, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { judgeApi } from "@/lib/client/api";
import { categoryLabel, judgeTotal, round } from "@/lib/scoring";
import { fmtScore } from "@/lib/labels";
import type { Entry, PlacementMode } from "@/lib/types";
import { Badge, Button, LiveBadge, Modal, Notice, Segmented, Select, cx } from "../ui";
import type { JudgeState } from "./JudgeApp";
import { CriterionPad } from "./ScoringScreen";

type PanelScore = { entry_id: string; seat_id: string; criteria_scores: Record<string, number>; penalties: number; total_score: number; notes: string | null };
interface Panel {
  categoryKey: string;
  categories: string[];
  placementMode: PlacementMode;
  activeEntryId: string | null;
  entries: Entry[];
  seats: { id: string; seat_number: number; judge_name: string | null }[];
  scores: PanelScore[];
  published: string[];
}
type Draft = { values: Record<string, number>; penalties: number; notes: string };

const ROMAN = ["", "I", "II", "III"];
const placeText = (p: Panel, e: Entry) =>
  p.placementMode === "thresholds" ? e.placement_label ?? null : e.computed_place ? `Locul ${ROMAN[e.computed_place] ?? e.computed_place}` : null;

export function CategoryPanel({ state, open, onClose, onSaved }: { state: JudgeState; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [key, setKey] = useState("");
  const [sort, setSort] = useState<"order" | "rank">("order");
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const me = state.seat.id;

  const load = useCallback(async () => {
    try {
      const p = await judgeApi<Panel>("panel", key ? { categoryKey: key } : {});
      setPanel(p);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [key]);

  // Se reîncarcă la fiecare schimbare live (note noi ale celorlalți jurați).
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [open, load, state]);

  const close = () => {
    setEditId(null);
    setDraft(null);
    setMsg("");
    setKey("");
    setPanel(null);
    onClose();
  };

  const rows = useMemo(() => {
    if (!panel) return [];
    const list = [...panel.entries];
    if (sort === "rank") list.sort((a, b) => (a.computed_place ?? 1e9) - (b.computed_place ?? 1e9) || a.run_order - b.run_order);
    return list;
  }, [panel, sort]);

  const scoreOf = (entryId: string, seatId: string) => panel?.scores.find((s) => s.entry_id === entryId && s.seat_id === seatId);
  const editing = editId ? panel?.entries.find((e) => e.id === editId) : undefined;
  const mine = editing ? scoreOf(editing.id, me) : undefined;

  const startEdit = (e: Entry) => {
    const s = scoreOf(e.id, me);
    if (!s) return;
    setMsg("");
    setError("");
    setEditId(e.id);
    setDraft({ values: { ...s.criteria_scores }, penalties: Number(s.penalties) || 0, notes: s.notes ?? "" });
  };

  const total = draft ? judgeTotal(state.criteria, draft.values, draft.penalties) : 0;
  const changed =
    !!draft && !!mine && (Number(mine.penalties) !== draft.penalties || state.criteria.some((c) => Number(mine.criteria_scores?.[c.id]) !== draft.values[c.id]) || (mine.notes ?? "") !== draft.notes);

  const save = async () => {
    if (!editing || !draft || !mine) return;
    setBusy(true);
    setError("");
    try {
      await judgeApi("submit", { entryId: editing.id, criteria_scores: draft.values, penalties: draft.penalties, notes: draft.notes });
      setMsg(`Nota pentru #${editing.start_number ?? "—"} ${editing.entry_name} a fost corectată: ${fmtScore(mine.total_score, 3)} → ${fmtScore(total, 3)}.`);
      setEditId(null);
      setDraft(null);
      await load();
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const title = editing ? `#${editing.start_number ?? "—"} ${editing.entry_name}` : "Categoria · notele juriului";

  return (
    <Modal open={open} onClose={close} title={title} wide>
      {!panel ? (
        error ? <Notice kind="error">{error}</Notice> : <p className="text-sm text-slate-400">Se încarcă…</p>
      ) : editing && draft && mine ? (
        <div className="flex flex-col gap-3">
          <Button variant="ghost" size="sm" className="self-start" onClick={() => { setEditId(null); setDraft(null); }}>
            <ArrowLeft className="size-4" /> Înapoi la categorie
          </Button>
          <div className="overflow-x-auto rounded-xl ring-1 ring-white/10">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-white/[0.04] text-xs text-slate-400">
                  <th className="px-2 py-1.5 text-left font-medium">Criteriu</th>
                  {panel.seats.map((s) => (
                    <th key={s.id} className={cx("px-2 py-1.5 text-right font-medium", s.id === me && "text-white")}>
                      {s.id === me ? "Tu" : `L${s.seat_number}${s.judge_name ? ` ${s.judge_name.split(" ")[0]}` : ""}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...state.criteria.map((c) => ({ id: c.id, name: c.name, get: (x: PanelScore) => x.criteria_scores?.[c.id] })), { id: "_p", name: "Penalizări", get: (x: PanelScore) => Number(x.penalties) || 0 }, { id: "_t", name: "Total", get: (x: PanelScore) => x.total_score }].map((r) => (
                  <tr key={r.id} className={cx("border-t border-white/[0.07]", r.id === "_t" && "font-semibold")}>
                    <td className="px-2 py-1.5">{r.name}</td>
                    {panel.seats.map((s) => {
                      const x = scoreOf(editing.id, s.id);
                      return <td key={s.id} className={cx("tabular px-2 py-1.5 text-right", s.id === me && "bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-white")}>{x ? fmtScore(r.get(x), 3) : "—"}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="text-sm font-medium">Nota ta</div>
          <div className="grid gap-3 lg:grid-cols-2">
            {state.criteria.map((c) => (
              <CriterionPad key={c.id} c={c} format={editing.format} value={draft.values[c.id]} disabled={busy} onChange={(v) => setDraft({ ...draft, values: { ...draft.values, [c.id]: v } })} />
            ))}
          </div>
          <div className="glass flex items-center gap-2 p-3">
            <span className="flex-1 text-sm font-medium">Penalizări</span>
            <Button variant="secondary" disabled={busy} onClick={() => setDraft({ ...draft, penalties: Math.max(0, round(draft.penalties - 0.1)) })} aria-label="Scade penalizarea"><Minus /></Button>
            <span className={cx("tabular w-16 text-center text-2xl font-black", draft.penalties > 0 ? "text-rose-300" : "text-slate-300")}>{fmtScore(draft.penalties)}</span>
            <Button variant="secondary" disabled={busy} onClick={() => setDraft({ ...draft, penalties: round(draft.penalties + 0.1) })} aria-label="Crește penalizarea"><Plus /></Button>
          </div>
          {error && <Notice kind="error">{error}</Notice>}
          <div className="sticky bottom-0 -mx-5 flex items-center gap-3 border-t border-white/10 px-5 py-3" style={{ background: "var(--color-panel)" }}>
            <div className="flex-1">
              <div className="text-[11px] uppercase tracking-widest text-slate-400">Total</div>
              <div className="tabular text-2xl font-black">
                <span className="text-slate-500">{fmtScore(mine.total_score, 3)}</span> → <span className="text-white">{fmtScore(total, 3)}</span>
              </div>
            </div>
            <Button size="lg" loading={busy} disabled={!changed} onClick={save}><Save className="size-5" /> Salvează</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {panel.categories.length > 1 && (
            <Select value={panel.categoryKey} onChange={(e) => { setKey(e.target.value); setPanel(null); }} aria-label="Categoria">
              {panel.categories.map((k) => <option key={k} value={k}>{categoryLabel(k)}</option>)}
            </Select>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-auto text-sm font-semibold">{categoryLabel(panel.categoryKey)}</span>
            <Segmented size="sm" value={sort} onChange={setSort} options={[{ value: "order", label: "Ordine intrare" }, { value: "rank", label: "Clasament" }]} />
          </div>
          {msg && <Notice kind="success">{msg}</Notice>}
          {error && <Notice kind="error">{error}</Notice>}
          <p className="text-xs text-slate-400">Atinge un dans ca să-ți corectezi nota. Locurile se recalculează automat, la tot juriul.</p>
          {rows.map((e) => {
            const own = scoreOf(e.id, me);
            const pub = panel.published.includes(e.id);
            const place = placeText(panel, e);
            return (
              <button
                key={e.id}
                type="button"
                disabled={!own || pub}
                onClick={() => startEdit(e)}
                className="glass flex flex-col gap-2 p-3 text-left transition hover:bg-white/[0.06] active:scale-[0.99] disabled:cursor-default disabled:hover:bg-transparent"
              >
                <div className="flex items-start gap-2">
                  <span className="tabular shrink-0 rounded-lg bg-[var(--accent)] px-2 py-0.5 text-sm font-black text-white">#{e.start_number ?? "—"}</span>
                  <div className="min-w-0 flex-1">
                    <div className="break-words font-semibold leading-tight">{e.entry_name}</div>
                    {e.club_name && <div className="truncate text-xs text-slate-400">{e.club_name}</div>}
                    {(e.id === panel.activeEntryId || place || pub) && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {e.id === panel.activeEntryId && <LiveBadge label="Pe scenă" />}
                        {place && <Badge className="bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40">{place}</Badge>}
                        {pub && <Badge><Lock className="size-3" /> Publicat</Badge>}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {panel.seats.map((s) => {
                    const x = scoreOf(e.id, s.id);
                    return (
                      <span key={s.id} className={cx("tabular rounded-md px-2 py-1 ring-1", s.id === me ? "bg-[color-mix(in_srgb,var(--accent)_25%,transparent)] text-white ring-[var(--accent)]" : "bg-white/[0.04] text-slate-300 ring-white/10")}>
                        {s.id === me ? "Tu" : `L${s.seat_number}`} <b>{x ? fmtScore(x.total_score, 3) : "—"}</b>
                      </span>
                    );
                  })}
                  <span className="tabular ml-auto text-sm font-bold text-white">Final {fmtScore(e.final_score, 3)}</span>
                </div>
                {!own && !pub && <div className="text-xs text-slate-500">Nu ai notat încă acest dans.</div>}
              </button>
            );
          })}
          {!rows.length && <p className="text-sm text-slate-400">Nu sunt dansuri în această categorie.</p>}
        </div>
      )}
    </Modal>
  );
}
