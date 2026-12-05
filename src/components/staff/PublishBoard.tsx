"use client";

import { AlertTriangle, CheckCircle2, ChevronDown, Clock, Eye, EyeOff, Megaphone, Radio, Rocket, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { TrophyIcon } from "../DanceIcons";
import { awardEligible, categoryKey, computeAll, computeAward, revealedEntries, thresholdTier } from "@/lib/scoring";
import { fmtScore } from "@/lib/labels";
import type { CompetitionBundle, Entry, Visibility } from "@/lib/types";
import { Badge, Button, confirmDialog, cx, toast } from "../ui";

type Computed = ReturnType<typeof computeAll>;
type Run = (a: string, b?: Record<string, unknown>, k?: string) => Promise<unknown>;
export type CatState = "ready" | "live" | "upcoming" | "published";
type Issue = { kind: "block" | "warn"; text: string };
export interface CatInfo {
  k: string;
  entries: Entry[];
  state: CatState;
  vis: Visibility;
  danced: number;
  scored: number;
  issues: Issue[];
}

const DONE = new Set(["completed", "dns"]);
const nr = (e: Entry) => `#${e.start_number ?? "—"}`;

export function categoryStates(bundle: CompetitionBundle, computed: Computed): CatInfo[] {
  const c = bundle.competition;
  const approved = bundle.seats.filter((s) => s.status === "approved");
  const seats = approved.length ? approved : bundle.seats;
  const have = new Set(bundle.scores.map((s) => `${s.entry_id}|${s.seat_id}`));
  const visOf = (k: string): Visibility => bundle.visibility.find((v) => categoryKey(v) === k)?.visibility ?? "live_only";
  const alertsFor = new Set(bundle.alerts.filter((a) => !a.resolved && a.entry_id).map((a) => a.entry_id));
  const groups = new Map<string, Entry[]>();
  for (const e of [...bundle.entries].sort((a, b) => a.run_order - b.run_order)) {
    const k = categoryKey(e);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(e);
  }
  return [...groups].map(([k, entries]) => {
    const vis = visOf(k);
    const issues: Issue[] = [];
    const danced = entries.filter((e) => DONE.has(e.status)).length;
    let scored = 0;
    for (const e of entries) {
      if (e.status === "dns") { scored++; continue; }
      const missing = seats.filter((s) => !have.has(`${e.id}|${s.id}`));
      if (!missing.length) scored++;
      else if (e.status === "completed") issues.push({ kind: "block", text: `Lipsește nota ${missing.map((s) => s.judge_name || `Juratului ${s.seat_number}`).join(", ")} la ${nr(e)}` });
      const r = computed.results.get(e.id);
      const lim = c.anomaly_spread_threshold;
      if (lim && r && r.spread > lim) issues.push({ kind: "warn", text: `Dispersie mare la ${nr(e)}: ${fmtScore(r.spread, 2)} puncte între jurați` });
      if (alertsFor.has(e.id)) issues.push({ kind: "warn", text: `Alertă de la juriu nerezolvată la ${nr(e)}` });
    }
    for (const t of computed.podiumTies.filter((t) => t.categoryKey === k)) issues.push({ kind: "block", text: `Egalitate pe locul ${t.place}, vezi Departajări` });
    if (bundle.tieBreaks.some((t) => t.status === "open" && t.category_key === k)) issues.push({ kind: "block", text: "Vot de departajare în desfășurare" });
    if (!seats.length) issues.push({ kind: "block", text: "Niciun jurat aprobat" });
    const started = danced > 0 || entries.some((e) => e.id === c.active_entry_id || e.status === "on_floor");
    const finished = danced === entries.length && scored === entries.length;
    const state: CatState = vis === "published" ? "published" : finished && !issues.some((i) => i.kind === "block") ? "ready" : started ? "live" : "upcoming";
    return { k, entries, state, vis, danced, scored, issues };
  });
}

export function useReadyNotifications(cats: CatInfo[]) {
  const prev = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ready = new Set(cats.filter((c) => c.state === "ready").map((c) => c.k));
    if (prev.current) for (const k of ready) if (!prev.current.has(k)) toast.info(`${k.split("|").join(" · ")} e gata de verificat și publicat`);
    prev.current = ready;
  }, [cats]);
}

const META: Record<CatState, { label: string; dot: string; ring: string; text: string; icon: React.ReactNode }> = {
  ready: { label: "Gata de publicat", dot: "bg-emerald-400 shadow-[0_0_12px_rgb(52_211_153)]", ring: "border-emerald-400/40 bg-[linear-gradient(160deg,rgb(16_185_129/0.12),transparent_55%)] shadow-[0_20px_50px_-30px_rgb(16_185_129/0.8)]", text: "text-emerald-300", icon: <CheckCircle2 className="size-4" /> },
  live: { label: "În desfășurare", dot: "bg-amber-400 shadow-[0_0_12px_rgb(251_191_36)] [animation:breathe_2s_ease-in-out_infinite]", ring: "border-amber-400/30 bg-[linear-gradient(160deg,rgb(251_191_36/0.08),transparent_55%)]", text: "text-amber-300", icon: <Radio className="size-4" /> },
  upcoming: { label: "Urmează", dot: "bg-slate-500", ring: "border-white/[0.07] bg-white/[0.02]", text: "text-slate-400", icon: <Clock className="size-4" /> },
  published: { label: "Publicate", dot: "bg-sky-400", ring: "border-sky-400/25 bg-sky-500/[0.04]", text: "text-sky-300", icon: <Eye className="size-4" /> },
};
const ORDER: CatState[] = ["ready", "live", "upcoming", "published"];

function Chips({ k }: { k: string }) {
  const [age, level, format] = k.split("|");
  const cls = ["bg-sky-500/15 text-sky-200", "bg-amber-500/15 text-amber-200", "bg-fuchsia-500/15 text-fuchsia-200"];
  return (
    <span className="flex flex-wrap gap-1.5">
      {[age, level, format].map((x, i) => x && <span key={i} className={cx("rounded-md px-2 py-0.5 text-xs font-bold", cls[i])}>{x}</span>)}
    </span>
  );
}

function Progress({ value, total, color }: { value: number; total: number; color: string }) {
  return (
    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
      <div className={cx("h-full rounded-full transition-[width] duration-700", color)} style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
    </div>
  );
}

export function PublishBoard({ bundle, computed, run, cats }: { bundle: CompetitionBundle; computed: Computed; run: Run; cats: CatInfo[] }) {
  const c = bundle.competition;
  const [filter, setFilter] = useState<CatState | "all">("all");
  const [bulk, setBulk] = useState(false);
  const count = (s: CatState) => cats.filter((x) => x.state === s).length;
  const byId = useMemo(() => new Map(bundle.entries.map((e) => [e.id, e])), [bundle.entries]);
  const awards = bundle.awards.map((a) => {
    const r = computeAward(a, bundle.entries, computed.results, computed.cascade, bundle.tieBreaks);
    const elig = bundle.entries.filter((e) => awardEligible(a, e));
    const deps = cats.filter((x) => x.entries.some((e) => elig.includes(e)));
    const state: CatState = a.is_published ? "published" : deps.length && deps.every((d) => d.state === "ready" || d.state === "published") && !r.tie ? "ready" : deps.some((d) => d.state !== "upcoming") ? "live" : "upcoming";
    return { a, r, deps, state };
  });
  const readyAwards = awards.filter((x) => x.state === "ready");
  const readyCats = cats.filter((x) => x.state === "ready");
  const setVis = (x: CatInfo, v: Visibility) => {
    const [age_group, level, format] = x.k.split("|");
    return run("setVisibility", { age_group, level, format, visibility: v, clearEntries: v !== "published" && x.state === "published" }, `vis:${x.k}`);
  };
  const revealed = useMemo(() => revealedEntries(bundle.visibility), [bundle.visibility]);
  const reveal = (e: Entry, published: boolean) => run("revealEntry", { entryId: e.id, published }, `rev:${e.id}`);
  const publishOne = async (x: CatInfo) => {
    if (x.state !== "ready" && !(await confirmDialog(<>Categoria <b className="text-white">{x.k.split("|").join(" · ")}</b> nu e încheiată sau are probleme nerezolvate. Publicul va vedea notele de până acum.</>, { title: "Publici oricum?", confirmLabel: "Publică" }))) return;
    await setVis(x, "published");
  };
  const publishAll = async () => {
    const n = readyCats.length + readyAwards.length;
    if (!n || !(await confirmDialog(<>Se publică <b className="text-white">{readyCats.length} categorii</b> și <b className="text-white">{readyAwards.length} premii speciale</b>. Publicul și ecranul TV le vor vedea imediat.</>, { title: "Publici tot ce e gata?", confirmLabel: "Publică tot" }))) return;
    setBulk(true);
    try {
      for (const x of readyCats) await setVis(x, "published");
      for (const x of readyAwards) await run("publishAward", { awardId: x.a.id, published: true });
    } finally {
      setBulk(false);
    }
  };
  const shown = cats.filter((x) => filter === "all" || x.state === filter);
  const totalDanced = cats.reduce((t, x) => t + x.danced, 0);
  const totalEntries = bundle.entries.length;

  return (
    <div className="flex flex-col gap-4">
      <section className="glass enter relative overflow-hidden p-4 sm:p-5">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_120%_at_0%_0%,color-mix(in_srgb,var(--accent)_22%,transparent),transparent_70%)]" />
        <div className="relative flex flex-wrap items-center gap-4">
          <div className="min-w-[14rem] flex-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">Progresul galei</div>
            <div className="mt-1 flex items-center gap-3">
              <span className="tabular whitespace-nowrap text-2xl font-black text-white">{totalDanced}<span className="text-base font-semibold text-slate-400"> / {totalEntries} dansuri</span></span>
              <Progress value={totalDanced} total={totalEntries} color="bg-[linear-gradient(90deg,var(--accent),#22d3ee)]" />
            </div>
          </div>
          <Button variant="success" size="lg" disabled={!readyCats.length && !readyAwards.length} loading={bulk} onClick={publishAll} className="w-full shrink-0 sm:w-auto">
            <Rocket className="size-5" /> Publică tot ce e gata{readyCats.length + readyAwards.length ? ` (${readyCats.length + readyAwards.length})` : ""}
          </Button>
        </div>
        <div className="relative mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ORDER.map((s) => (
            <button key={s} type="button" onClick={() => setFilter(filter === s ? "all" : s)} aria-pressed={filter === s} className={cx("flex items-center gap-3 rounded-2xl border p-3 text-left transition hover:bg-white/[0.05]", filter === s ? "border-white/30 bg-white/[0.07]" : "border-white/[0.07]")}>
              <span className={cx("size-3 shrink-0 rounded-full", META[s].dot)} />
              <span className="min-w-0">
                <span className="tabular block text-2xl font-black leading-none text-white">{count(s)}</span>
                <span className={cx("mt-1 block text-xs font-semibold", META[s].text)}>{META[s].label}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="relative mt-3 text-xs text-slate-400">Publicul și ecranul TV văd doar ce publici. Fișele și diplomele le poți descărca oricând, fără publicare.</p>
      </section>

      {bundle.awards.length > 0 && (
        <section className="glass enter p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-white"><TrophyIcon className="size-6" /> Premii speciale</h2>
          <div className="grid gap-2 md:grid-cols-2">
            {awards.filter((x) => filter === "all" || x.state === filter).map(({ a, r, deps, state }) => (
              <div key={a.id} className={cx("rounded-2xl border p-3", META[state].ring)}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-white">{a.name}</div>
                    <div className={cx("mt-0.5 flex items-center gap-1 text-xs font-semibold", META[state].text)}>{META[state].icon}{state === "upcoming" ? "Categoriile n-au început" : state === "live" ? `${deps.filter((d) => d.state === "ready" || d.state === "published").length}/${deps.length} categorii încheiate` : META[state].label}{a.prize_label && <span className="font-normal text-slate-500">· {a.prize_label} (intern)</span>}</div>
                  </div>
                  <Button size="sm" variant={a.is_published ? "ghost" : state === "ready" ? "success" : "secondary"} onClick={() => run("publishAward", { awardId: a.id, published: !a.is_published })}>
                    {a.is_published ? <><EyeOff className="size-4" /> Retrage</> : <><Megaphone className="size-4" /> Publică</>}
                  </Button>
                </div>
                {r.winners.length > 0 && state !== "upcoming" && (
                  <ol className="mt-2 flex flex-col gap-1 text-sm">
                    {r.winners.map((id) => <li key={id} className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-2 py-1"><span className="text-amber-300">★</span><span className="min-w-0 flex-1 truncate">{nr(byId.get(id)!)} {byId.get(id)?.entry_name}</span><span className="tabular text-slate-400">{fmtScore(computed.results.get(id)?.final ?? null, 3)}</span></li>)}
                  </ol>
                )}
                {r.tie && <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-fuchsia-300"><AlertTriangle className="size-4" /> Egalitate între {r.tie.length} candidați, vezi Departajări</div>}
              </div>
            ))}
          </div>
        </section>
      )}

      {ORDER.filter((s) => filter === "all" || filter === s).map((s) => {
        const list = shown.filter((x) => x.state === s);
        if (!list.length) return null;
        return (
          <section key={s} className="flex flex-col gap-2">
            <h3 className={cx("flex items-center gap-2 px-1 text-xs font-black uppercase tracking-[0.18em]", META[s].text)}><span className={cx("size-2.5 rounded-full", META[s].dot)} />{META[s].label} · {list.length}</h3>
            <div className={cx("grid gap-3", s === "upcoming" ? "gap-2 sm:grid-cols-2 xl:grid-cols-3" : "lg:grid-cols-2")}>
              {list.map((x) => <CatCard key={x.k} x={x} bundle={bundle} computed={computed} onPublish={() => publishOne(x)} setVis={(v) => setVis(x, v)} compact={s === "upcoming"} placement={c.placement_mode === "thresholds"} revealed={revealed} onReveal={reveal} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function CatCard({ x, bundle, computed, onPublish, setVis, compact, placement, revealed, onReveal }: { x: CatInfo; bundle: CompetitionBundle; computed: Computed; onPublish: () => void; setVis: (v: Visibility) => void; compact: boolean; placement: boolean; revealed: Set<string>; onReveal: (e: Entry, published: boolean) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const m = META[x.state];
  const ranked = x.entries.filter((e) => computed.places.has(e.id)).sort((a, b) => computed.places.get(a.id)! - computed.places.get(b.id)!);
  const rows = new Map(computed.rows.map((r) => [r.id, r]));
  const verified = x.vis === "desk_ready";
  const shownCount = x.state === "published" ? 0 : x.entries.filter((e) => revealed.has(e.id)).length;
  if (compact)
    return (
      <div className={cx("flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-2.5", m.ring)}>
        <Chips k={x.k} />
        <span className="text-xs text-slate-500">{x.entries.length} {x.entries.length === 1 ? "dans" : "dansuri"} · de la #{x.entries[0]?.start_number ?? "—"}</span>
      </div>
    );
  const blocks = x.issues.filter((i) => i.kind === "block");
  const warns = x.issues.filter((i) => i.kind === "warn");
  return (
    <article className={cx("enter flex flex-col gap-3 rounded-3xl border p-4", m.ring)}>
      <header className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <Chips k={x.k} />
          <div className={cx("mt-1.5 flex items-center gap-1.5 text-xs font-bold", m.text)}>{m.icon}{m.label}{verified && <Badge className="ml-1 bg-amber-500/15 text-amber-200"><ShieldCheck className="size-3" /> Verificat</Badge>}{shownCount > 0 && <Badge className="ml-1 bg-sky-500/15 text-sky-200"><Eye className="size-3" /> Public: {shownCount}/{x.entries.length} dansuri</Badge>}</div>
        </div>
        {x.state === "published" ? (
          <Button size="sm" variant="ghost" onClick={() => setVis("desk_ready")}><EyeOff className="size-4" /> Retrage</Button>
        ) : (
          <span className="flex gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => setVis(verified ? "live_only" : "desk_ready")} title="Marchează că ai verificat notele"><ShieldCheck className={cx("size-4", verified && "text-amber-300")} /> {verified ? "Verificat" : "Verifică"}</Button>
            <Button size="sm" variant={x.state === "ready" ? "success" : "secondary"} onClick={onPublish}><Megaphone className="size-4" /> Publică</Button>
          </span>
        )}
      </header>
      <div className="grid grid-cols-2 gap-3 text-xs text-slate-400">
        <div><div className="mb-1 flex justify-between"><span>Au dansat</span><b className="tabular text-white">{x.danced}/{x.entries.length}</b></div><Progress value={x.danced} total={x.entries.length} color="bg-sky-400" /></div>
        <div><div className="mb-1 flex justify-between"><span>Notați complet</span><b className="tabular text-white">{x.scored}/{x.entries.length}</b></div><Progress value={x.scored} total={x.entries.length} color="bg-emerald-400" /></div>
      </div>
      {(blocks.length > 0 || warns.length > 0) && x.state !== "published" && (
        <ul className="flex flex-col gap-1 text-xs">
          {[...blocks, ...warns].slice(0, 4).map((i, n) => <li key={n} className={cx("flex items-start gap-1.5 rounded-lg px-2 py-1", i.kind === "block" ? "bg-rose-500/10 text-rose-200" : "bg-amber-500/10 text-amber-200")}><AlertTriangle className="mt-px size-3.5 shrink-0" />{i.text}</li>)}
          {blocks.length + warns.length > 4 && <li className="px-2 text-slate-500">și încă {blocks.length + warns.length - 4}…</li>}
        </ul>
      )}
      {ranked.length > 0 && (
        <div>
          <ol className="flex flex-col gap-1">
            {(open ? ranked : ranked.slice(0, 3)).map((e) => {
              const p = computed.places.get(e.id)!;
              const row = rows.get(e.id);
              const tier = placement ? thresholdTier(row?.placement_label ?? null, bundle.thresholds)?.tier : p;
              return (
                <li key={e.id} className="flex items-start gap-2.5 rounded-xl bg-white/[0.04] px-2 py-1.5 text-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {tier && tier <= 3 ? <img src={`/art/medal${tier}.webp`} alt="" className="size-7 shrink-0 object-contain" /> : <span className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-xs font-black">{p}</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate"><span className="text-slate-500">{nr(e)}</span> <span className="font-semibold text-white">{e.entry_name}</span></span>
                    {(e.club_name || e.coach_name || e.participants?.length > 0) && (
                      <span className="block text-xs leading-snug text-slate-400">
                        {[e.club_name, e.coach_name && `Antrenor: ${e.coach_name}`].filter(Boolean).join(" · ")}
                        {e.participants?.length > 0 && <span className="block text-slate-500">{e.participants.join(", ")}</span>}
                      </span>
                    )}
                  </span>
                  {placement && row?.placement_label && <span className="hidden shrink-0 text-xs text-slate-400 sm:inline">{row.placement_label}</span>}
                  <span className="tabular shrink-0 font-bold text-white">{fmtScore(row?.final_score ?? null, 3)}</span>
                  {x.state !== "published" && (
                    <Button size="sm" variant={revealed.has(e.id) ? "ghost" : "secondary"} className="shrink-0" title={revealed.has(e.id) ? "Ascunde din nou acest dans" : "Publică doar acest dans (ex. la premiere)"} onClick={() => onReveal(e, !revealed.has(e.id))}>
                      {revealed.has(e.id) ? <><EyeOff className="size-4" /><span className="hidden sm:inline"> Retrage</span></> : <><Megaphone className="size-4" /><span className="hidden sm:inline"> Publică</span></>}
                    </Button>
                  )}
                </li>
              );
            })}
          </ol>
          {ranked.length > 3 && <button type="button" onClick={() => setOpen(!open)} className="mt-1.5 flex items-center gap-1 px-1 text-xs font-semibold text-slate-400 hover:text-white"><ChevronDown className={cx("size-4 transition", open && "rotate-180")} />{open ? "Restrânge" : `Tot clasamentul (${ranked.length})`}</button>}
        </div>
      )}
    </article>
  );
}
