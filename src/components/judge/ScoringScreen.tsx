"use client";

import { AlertTriangle, CheckCircle2, ChevronRight, CloudOff, Lock, Minus, Plus, Send, Users, Vote } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, judgeApi } from "@/lib/client/api";
import { later } from "@/lib/client/live";
import { scoreQueue, type QueuedScore } from "@/lib/client/offline-queue";
import { categoryLabel, judgeTotal, round } from "@/lib/scoring";
import { ENTRY_STATUS_LABEL, fmtScore } from "@/lib/labels";
import type { Criterion, Entry } from "@/lib/types";
import { Badge, Button, LiveBadge, Modal, Notice, Textarea, cx } from "../ui";
import { CategoryPanel } from "./CategoryPanel";
import type { JudgeState } from "./JudgeApp";

type Draft = { values: Record<string, number | undefined>; penalties: number; notes: string };
const BUILD = process.env.NEXT_PUBLIC_BUILD ?? "";
const emptyDraft = (): Draft => ({ values: {}, penalties: 0, notes: "" });

function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    const request = async () => {
      try {
        if (nav.wakeLock && document.visibilityState === "visible") lock = await nav.wakeLock.request("screen");
      } catch {}
    };
    request();
    const onVis = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      lock?.release().catch(() => {});
    };
  }, []);
}

export function ScoringScreen({ state, reload, online }: { state: JudgeState; reload: () => void; online: boolean }) {
  useWakeLock();
  const { criteria, activeEntry: entry, myScores } = state;
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [queue, setQueue] = useState<QueuedScore[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success" | "warning"; text: string } | null>(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const syncing = useRef(false);

  const refreshQueue = useCallback(async () => setQueue(await scoreQueue.all()), []);

  const flush = useCallback(async () => {
    if (syncing.current) return;
    syncing.current = true;
    try {
      for (const item of await scoreQueue.all()) {
        try {
          await judgeApi("submit", item.payload);
          await scoreQueue.remove(item.key);
        } catch (e) {
          const err = e as ApiError;
          if (err.status === 0 || err.status >= 500) break;
          await scoreQueue.remove(item.key);
          setMsg({ kind: "error", text: `Nota nu a fost acceptată: ${err.message}` });
        }
      }
    } finally {
      syncing.current = false;
      await refreshQueue();
      reload();
    }
  }, [refreshQueue, reload]);

  useEffect(() => {
    const cancel = later(flush);
    const t = setInterval(() => navigator.onLine && flush(), 5000);
    window.addEventListener("online", flush);
    return () => {
      cancel();
      clearInterval(t);
      window.removeEventListener("online", flush);
    };
  }, [flush]);

  const entryId = entry?.id;
  const seen = useRef<string | undefined>(undefined);
  const pending = useRef({ queue, drafts });
  useEffect(() => {
    pending.current = { queue, drafts };
  }, [queue, drafts]);
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  }, []);
  useEffect(() => {
    if (!entryId || seen.current === entryId) return;
    const first = seen.current === undefined;
    seen.current = entryId;
    const { queue: q, drafts: d } = pending.current;
    const idle = q.length === 0 && Object.values(d).every((x) => Object.keys(x.values).length === 0 && !x.notes);
    if (!first && idle && BUILD && state.version && state.version !== BUILD) {
      location.reload();
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    const toTop = () => {
      window.scrollTo(0, 0);
      if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    };
    toTop();
    const raf = requestAnimationFrame(toTop);
    const timers = [150, 400, 900].map((ms) => setTimeout(toTop, ms));
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, [entryId, state.version]);

  const submitted = entry ? myScores.find((s) => s.entry_id === entry.id) : undefined;
  const queued = entry ? queue.find((q) => q.entryId === entry.id) : undefined;
  const editable = !!entry && !queued && (!submitted || submitted.unlocked_for_edit) && entry.status !== "dns" && (!entry.is_locked || !!submitted?.unlocked_for_edit);

  const draft: Draft = useMemo(() => {
    if (!entry) return emptyDraft();
    if (drafts[entry.id]) return drafts[entry.id];
    if (submitted) return { values: { ...submitted.criteria_scores }, penalties: Number(submitted.penalties), notes: submitted.notes ?? "" };
    return emptyDraft();
  }, [entry, drafts, submitted]);

  const setDraft = (d: Partial<Draft>) => entry && setDrafts((all) => ({ ...all, [entry.id]: { ...draft, ...d } }));
  const complete = criteria.every((c) => typeof draft.values[c.id] === "number");
  const total = judgeTotal(criteria, draft.values as Record<string, number>, draft.penalties);

  const send = async () => {
    if (!entry) return;
    setConfirm(false);
    const payload = { entryId: entry.id, criteria_scores: draft.values, penalties: draft.penalties, notes: draft.notes };
    const item: QueuedScore = { key: `${entry.id}`, entryId: entry.id, payload, createdAt: Date.now() };
    await scoreQueue.put(item);
    await refreshQueue();
    setMsg({ kind: "success", text: online ? "Nota se trimite…" : "Offline: nota e salvată pe tabletă și se trimite automat." });
    await flush();
    setMsg((m) => (m?.text === "Nota se trimite…" ? null : m));
    setDrafts((all) => {
      const n = { ...all };
      delete n[entry.id];
      return n;
    });
  };

  const openTie = state.tieBreaks.find((t) => !t.myVote);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 p-3 pb-28">
      {queue.length > 0 && (
        <Notice kind="warning">
          <span className="flex items-center gap-2"><CloudOff className="size-4" /> {queue.length} notă(e) în așteptare — se sincronizează automat la reconectare.</span>
        </Notice>
      )}
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      {state.collab && (
        <button
          type="button"
          onClick={() => setPanelOpen(true)}
          className="enter flex w-full items-center gap-3 rounded-2xl bg-[linear-gradient(135deg,var(--accent),#c026d3)] p-3 text-left text-white shadow-[0_10px_40px_-12px_var(--accent)] ring-1 ring-white/20 transition hover:brightness-110 active:scale-[0.99] sm:p-4"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-white/30"><Users className="size-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-black leading-tight">Vezi categoria și notele</span>
            <span className="block truncate text-sm text-white/85">{entry ? categoryLabel(`${entry.age_group}|${entry.level}|${entry.format}`) : "Toate dansurile notate"} · corecturi</span>
          </span>
          <ChevronRight className="size-6 shrink-0" />
        </button>
      )}

      {!entry ? (
        <div className="glass enter flex flex-col items-center gap-3 p-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-white/[0.05] ring-1 ring-white/10"><span className="live-dot text-[var(--accent)]" /></span>
          <p className="text-lg font-semibold">Așteaptă următoarea intrare pe scenă</p>
          <p className="text-sm text-slate-400">Masa tehnică va activa automat următorul participant.</p>
          {state.upcoming.length > 0 && (
            <ul className="w-full max-w-md text-left text-sm">
              {state.upcoming.slice(0, 5).map((e) => (
                <li key={e.id} className="flex justify-between border-b border-white/[0.07] py-1">
                  <span>#{e.start_number ?? "—"} {e.entry_name}</span>
                  <span className="text-slate-500">{ENTRY_STATUS_LABEL[e.status]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <>
          <EntryCard entry={entry} onWrong={() => setAlertOpen(true)} />
          {submitted && !submitted.unlocked_for_edit && (
            <div className="enter flex items-center gap-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 shadow-[0_0_50px_-20px_rgb(16_185_129)]">
              <span className="pad-pop flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_30px_-4px_rgb(16_185_129)]"><CheckCircle2 className="size-7" /></span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-emerald-100">Notă trimisă</div>
                <div className="text-xs text-emerald-200/70">{state.collab ? "Pentru corecturi, apasă „Vezi categoria și notele”." : "Pentru corecturi, cere deblocarea la masa tehnică."}</div>
              </div>
              <div className="tabular text-3xl font-black text-emerald-200">{fmtScore(submitted.total_score, 3)}</div>
            </div>
          )}
          {submitted?.unlocked_for_edit && <Notice kind="warning">Masa tehnică a deblocat nota pentru corectură. Modifică și retrimite.</Notice>}
          {entry.is_locked && !submitted && <Notice kind="warning"><span className="flex items-center gap-2"><Lock className="size-4" /> Intrarea este închisă de masa tehnică.</span></Notice>}
          {criteria.length === 0 && <Notice kind="error">Competiția nu are criterii configurate.</Notice>}
          <div className="grid gap-3 md:grid-cols-2">
            {criteria.map((c) => (
              <CriterionPad
                key={c.id}
                c={c}
                format={entry.format}
                value={draft.values[c.id]}
                disabled={!editable}
                onChange={(v) => setDraft({ values: { ...draft.values, [c.id]: v } })}
              />
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="glass p-4 md:p-3">
              <div className="mb-2 text-sm font-medium">Penalizări</div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="md" className="max-md:h-14 max-md:px-6 max-md:text-lg" disabled={!editable} onClick={() => setDraft({ penalties: Math.max(0, round(draft.penalties - 0.1)) })} aria-label="Scade penalizarea">
                  <Minus />
                </Button>
                <div className={cx("tabular flex-1 text-center text-4xl font-black md:text-3xl", draft.penalties > 0 ? "text-rose-300" : "text-slate-300")}>{fmtScore(draft.penalties)}</div>
                <Button variant="secondary" size="md" className="max-md:h-14 max-md:px-6 max-md:text-lg" disabled={!editable} onClick={() => setDraft({ penalties: round(draft.penalties + 0.1) })} aria-label="Crește penalizarea">
                  <Plus />
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {[0.5, 1].map((p) => (
                  <Button key={p} variant="ghost" size="sm" disabled={!editable} onClick={() => setDraft({ penalties: round(draft.penalties + p) })}>+{p}</Button>
                ))}
                <Button variant="ghost" size="sm" disabled={!editable} onClick={() => setDraft({ penalties: 0 })}>Resetează</Button>
              </div>
            </div>
            <div className="glass p-4 md:p-3">
              <div className="mb-2 text-sm font-medium">Observații (opțional)</div>
              <Textarea rows={3} value={draft.notes} disabled={!editable} onChange={(e) => setDraft({ notes: e.target.value })} />
            </div>
          </div>
        </>
      )}

      {entry && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/75 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          <div className="pointer-events-none absolute inset-x-0 -top-px h-px bg-[linear-gradient(90deg,transparent,var(--accent),transparent)]" />
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <div className="flex-1">
              <div className="text-[11px] font-medium uppercase tracking-widest text-slate-400">Total jurat</div>
              <div key={complete ? total : "x"} className={cx("tabular pad-pop text-4xl font-black", complete ? "glow-text text-white" : "text-slate-600")}>{complete ? fmtScore(total, 3) : "—"}</div>
            </div>
            {queued ? (
              <Badge className="bg-amber-700 text-white">În sincronizare…</Badge>
            ) : (
              <Button size="lg" className="min-w-44" disabled={!editable || !complete} onClick={() => setConfirm(true)}>
                <Send className="size-5" /> Trimite nota
              </Button>
            )}
          </div>
        </div>
      )}

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Confirmă nota">
        {entry && (
          <div className="flex flex-col gap-3">
            <div className="text-sm text-slate-300">#{entry.start_number ?? "—"} {entry.entry_name}</div>
            <table className="w-full text-sm">
              <tbody>
                {criteria.map((c) => (
                  <tr key={c.id} className="border-b border-white/[0.07]">
                    <td className="py-1">{c.name}</td>
                    <td className="tabular py-1 text-right font-semibold">{fmtScore(draft.values[c.id] as number)}</td>
                  </tr>
                ))}
                <tr className="border-b border-white/[0.07]">
                  <td className="py-1">Penalizări</td>
                  <td className="tabular py-1 text-right">−{fmtScore(draft.penalties)}</td>
                </tr>
                <tr>
                  <td className="py-2 font-semibold">Total</td>
                  <td className="tabular py-2 text-right text-xl font-bold">{fmtScore(total, 3)}</td>
                </tr>
              </tbody>
            </table>
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)}>Înapoi</Button>
              <Button className="flex-1" onClick={send}><Send className="size-4" /> Confirmă</Button>
            </div>
          </div>
        )}
      </Modal>

      <WrongEntryModal open={alertOpen} onClose={() => setAlertOpen(false)} entry={entry} onSent={() => setMsg({ kind: "success", text: "Alerta a fost trimisă la masa tehnică." })} />
      {state.collab && <CategoryPanel state={state} open={panelOpen} onClose={() => setPanelOpen(false)} onSaved={reload} />}
      {openTie && <TieBallot tie={openTie} onVoted={reload} />}
    </main>
  );
}

function EntryCard({ entry, onWrong }: { entry: Entry; onWrong: () => void }) {
  return (
    <div key={entry.id} className="glass stage-card enter p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        <LiveBadge label="Pe scenă" />
        <div className="ml-auto"><Button variant="ghost" size="sm" onClick={onWrong} className="-my-1 text-amber-400">
          <AlertTriangle className="size-4" /> Intrare greșită
        </Button></div>
      </div>
      <div className="flex items-start gap-3">
        <div className="tabular shrink-0 rounded-2xl bg-[var(--accent)] px-3 py-2 text-2xl sm:px-4 sm:py-2.5 sm:text-3xl font-black text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_10px_40px_-8px_var(--accent)]">#{entry.start_number ?? "—"}</div>
        <div className="min-w-0 flex-1">
          <div className="break-words text-xl font-bold leading-tight tracking-tight text-white sm:text-2xl">{entry.entry_name}</div>
          {entry.participants.length > 0 && <div className="text-sm text-slate-300">{entry.participants.join(", ")}</div>}
          <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-400">
            {entry.club_name && <span>{entry.club_name}</span>}
            {entry.coach_name && <span>Antrenor: {entry.coach_name}</span>}
            <span>{categoryLabel(`${entry.age_group}|${entry.level}|${entry.format}`)}</span>
            <Badge>{ENTRY_STATUS_LABEL[entry.status]}</Badge>
          </div>
        </div>
      </div>
    </div>
  );
}

function stepValues(c: Criterion) {
  const min = Number(c.min_score);
  const max = Number(c.max_score);
  const labels = Array.isArray(c.scale_labels) ? c.scale_labels : [];
  if (labels.length) return labels.map((l) => Number(l.value)).filter((v) => v >= min && v <= max);
  const span = max - min;
  const unit = span <= 12 ? 1 : span <= 30 ? 2 : Math.ceil(span / 10);
  const out: number[] = [];
  for (let v = min; v <= max + 1e-9; v += unit) out.push(round(v));
  if (out[out.length - 1] !== max) out.push(max);
  return out;
}

export function CriterionPad({ c, format, value, disabled, onChange }: { c: Criterion; format: string; value: number | undefined; disabled: boolean; onChange: (v: number) => void }) {
  const min = Number(c.min_score);
  const max = Number(c.max_score);
  const step = Number(c.step);
  const quick = stepValues(c);
  const hint = c.context_hints?.[format] ?? c.context_hints?.["*"];
  const label = (Array.isArray(c.scale_labels) ? c.scale_labels : [])
    .filter((l) => value !== undefined && Number(l.value) <= value)
    .sort((a, b) => Number(b.value) - Number(a.value))[0]?.label;
  const set = (v: number) => onChange(Math.min(max, Math.max(min, round(Math.round((v - min) / step) * step + min))));
  return (
    <div className={cx("glass enter p-4 transition-all md:p-3 duration-300", value !== undefined && "border-[color-mix(in_srgb,var(--accent)_55%,transparent)] shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_0_40px_-18px_var(--accent)]")}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold">{c.name}</div>
          {c.description && <div className="text-xs text-slate-400">{c.description}</div>}
          {hint && <div className="mt-1 rounded bg-sky-950/70 px-2 py-1 text-xs text-sky-200">{hint}</div>}
        </div>
        <div className="text-right">
          <div key={value ?? "x"} className={cx("tabular pad-pop text-5xl font-black md:text-4xl", value === undefined ? "text-slate-600" : "glow-text text-white")}>{value === undefined ? "—" : fmtScore(value)}</div>
          <div className="text-xs text-slate-500">{label ?? `${fmtScore(min)}–${fmtScore(max)}`}</div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 md:mt-2">
        <Button variant="secondary" size="md" className="max-md:h-14 max-md:px-6 max-md:text-lg" disabled={disabled} onClick={() => set((value ?? min) - step)} aria-label={`Scade ${c.name}`}>
          <Minus />
        </Button>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value ?? min}
          disabled={disabled}
          onChange={(e) => set(Number(e.target.value))}
          className="h-10 flex-1 accent-[var(--accent)]"
          aria-label={c.name}
        />
        <Button variant="secondary" size="md" className="max-md:h-14 max-md:px-6 max-md:text-lg" disabled={disabled} onClick={() => set(value === undefined ? max : value + step)} aria-label={`Crește ${c.name}`}>
          <Plus />
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 md:mt-2">
        {quick.map((v) => (
          <button
            key={v}
            disabled={disabled}
            onClick={() => set(v)}
            className={cx(
              "tabular h-14 min-w-14 flex-1 rounded-xl px-2 text-lg font-bold md:h-10 md:min-w-10 md:text-base ring-1 transition-all duration-150 active:scale-90 disabled:opacity-40",
              value === v
                ? "pad-pop bg-[var(--accent)] text-white ring-white/30 shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_0_28px_-4px_var(--accent)]"
                : "bg-white/[0.05] text-slate-200 ring-white/10 hover:bg-white/[0.1] hover:ring-white/20",
            )}
          >
            {fmtScore(v)}
          </button>
        ))}
      </div>
    </div>
  );
}

function WrongEntryModal({ open, onClose, entry, onSent }: { open: boolean; onClose: () => void; entry: Entry | null; onSent: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    setBusy(true);
    setError("");
    try {
      await judgeApi("alert", { entryId: entry?.id, kind: "wrong_entry", message: text });
      setText("");
      onSent();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Semnalează intrare greșită">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-400">Pe scenă evoluează alt participant decât cel afișat? Trimite o alertă la masa tehnică.</p>
        <Textarea rows={3} placeholder="Ex.: pe scenă este nr. 115" value={text} onChange={(e) => setText(e.target.value)} />
        {error && <Notice kind="error">{error}</Notice>}
        <Button variant="warning" loading={busy} onClick={send}><AlertTriangle className="size-4" /> Trimite alerta</Button>
      </div>
    </Modal>
  );
}

function TieBallot({ tie, onVoted }: { tie: JudgeState["tieBreaks"][number]; onVoted: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const vote = async (entryId: string) => {
    setBusy(entryId);
    setError("");
    try {
      await judgeApi("vote", { tieBreakId: tie.id, entryId });
      onVoted();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <Modal open title={<span className="flex items-center gap-2"><Vote className="size-5" /> Departajare — vot juriu</span>}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-400">
          Egalitate perfectă {tie.special_award_id ? "la un premiu special" : `în categoria ${categoryLabel(tie.category_key)}`}. Votează câștigătorul.
        </p>
        {tie.candidates.map((e) => (
          <Button key={e.id} variant="secondary" size="lg" className="justify-start text-left" loading={busy === e.id} disabled={!!busy} onClick={() => vote(e.id)}>
            #{e.start_number ?? "—"} {e.entry_name}
            {e.club_name ? <span className="text-sm text-slate-400">· {e.club_name}</span> : null}
          </Button>
        ))}
        {error && <Notice kind="error">{error}</Notice>}
      </div>
    </Modal>
  );
}
