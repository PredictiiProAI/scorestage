"use client";

import { PublicQrButton } from "../PublicQr";
import Link from "next/link";
import { MembersLink } from "../MembersLink";
import { AlertTriangle, Bell, Megaphone, CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, Lock, Settings2, MonitorPlay, Pause, Play, Search, Unlock, Vote, Wifi } from "lucide-react";
import { JuryIcon, TrophyIcon } from "../DanceIcons";
import { useMemo, useState } from "react";
import { categoryKey, categoryLabel, computeAll, computeAward, judgeTotal, thresholdTier } from "@/lib/scoring";
import { COMPETITION_STATUS_LABEL, ENTRY_STATUS_COLOR, ENTRY_STATUS_LABEL, clubCoach, fmtScore, members } from "@/lib/labels";
import type { CompetitionBundle, Entry, EntryStatus } from "@/lib/types";
import { AssistantButton } from "../assistant/AssistantButton";
import { GuideButton } from "../guide/GuideButton";
import { LogoutButton, StaffGate } from "../StaffGate";
import { Badge, Button, Card, Input, LiveBadge, LiveDot, Modal, Notice, Segmented, Spinner, Tabs, TopBar, ask, confirmDialog, cx } from "../ui";
import { CompetitionPicker, useCompetitionList } from "./CompetitionPicker";
import { BackupButtons } from "./BackupButtons";
import { ClubPacksButton, DiplomasButton } from "./DiplomasButton";
import { SeatsPanel, isOnline } from "./SeatsPanel";
import { useAction, useBundle } from "./useBundle";
import { PublishBoard, categoryStates, useReadyNotifications } from "./PublishBoard";
import { AnnouncePanel } from "./AnnouncePanel";

type Tab = "floor" | "judges" | "results" | "ties" | "alerts" | "announce";
type Run = (a: string, b?: Record<string, unknown>, k?: string) => Promise<unknown>;

export function DeskApp() {
  return (
    <StaffGate title="Masa tehnică">
      {(staff, logout) => <Desk initial={staff.competitionId} logout={logout} />}
    </StaffGate>
  );
}

function Desk({ initial, logout }: { initial: string | null; logout: () => void }) {
  const list = useCompetitionList();
  const [picked, setPicked] = useState<string | null>(initial);
  const cid = picked ?? (list?.length ? (list.find((c) => c.id === localStorage.getItem("ss_desk_cid")) ?? list[0]).id : null);
  const setCid = (id: string) => {
    localStorage.setItem("ss_desk_cid", id);
    setPicked(id);
  };
  const { bundle, error, reload, connected } = useBundle(cid);
  const { run, busy } = useAction(cid, reload);
  const [tab, setTab] = useState<Tab>("floor");

  return (
    <div className="flex flex-1 flex-col" style={{ ["--accent" as string]: bundle?.competition.accent_color ?? "#7c3aed" }}>
      <TopBar crumb="Masa tehnică">
        {list && list.length > 1 && <CompetitionPicker list={list} value={cid} onChange={setCid} />}
        <span className={cx("flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1", connected ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/30" : "bg-white/[0.05] text-slate-400 ring-white/10")}>
          {connected ? <LiveDot /> : <Wifi className="size-3.5" />} {connected ? "Realtime" : "Polling"}
        </span>
        <Link href="/admin" onClick={() => cid && localStorage.setItem("ss_desk_cid", cid)} aria-label="Administrare" title="Administrare"><Button size="sm" variant="secondary"><Settings2 className="size-4" /> <span className="hidden sm:inline">Administrare</span></Button></Link>
        <AssistantButton mode="staff" competitionId={cid} />
        <GuideButton parts={["masa", "departajare", "juriu", "admin"]} />
        <LogoutButton onClick={logout} />
      </TopBar>
      {!cid ? (
        <p className="mx-auto w-full max-w-7xl px-4 py-10 text-slate-400 sm:px-6 lg:px-8">{list?.length === 0 ? "Nu există competiții. Creează una în Administrare." : "Alege o competiție."}</p>
      ) : !bundle ? (
        <Spinner label={error || undefined} />
      ) : (
        <DeskBody bundle={bundle} run={run} busy={busy} tab={tab} setTab={setTab} />
      )}
    </div>
  );
}

function DeskBody({ bundle, run, busy, tab, setTab }: { bundle: CompetitionBundle; run: Run; busy: string | null; tab: Tab; setTab: (t: Tab) => void }) {
  const c = bundle.competition;
  const computed = useMemo(
    () => computeAll(c, bundle.criteria, bundle.thresholds, bundle.entries, bundle.scores, bundle.tieBreaks),
    [c, bundle],
  );
  const pending = bundle.seats.filter((s) => s.status === "pending").length;
  const cats = useMemo(() => categoryStates(bundle, computed), [bundle, computed]);
  useReadyNotifications(cats);
  const ready = cats.filter((x) => x.state === "ready").length;
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-2">
        <span className="size-3 rounded-full" style={{ background: c.accent_color, boxShadow: `0 0 14px ${c.accent_color}` }} />
        <h1 className="mr-auto text-2xl font-bold tracking-tight text-white">{c.name}</h1>
        <Segmented
          size="sm"
          value={c.status}
          onChange={(v) => run("setCompetitionStatus", { status: v })}
          tone={(v) => (v === "live" ? "bg-rose-500/80" : v === "completed" ? "bg-sky-600" : undefined)}
          options={(["draft", "live", "completed"] as const).map((s) => ({ value: s, label: s === "live" ? <span className="flex items-center gap-1.5">{c.status === "live" && <LiveDot className="text-white" />}{COMPETITION_STATUS_LABEL[s]}</span> : COMPETITION_STATUS_LABEL[s] }))}
        />
        <a href={`/e/${c.slug}`} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm"><ExternalLink className="size-4" /> Pagina publică</Button></a>
        <a href={`/e/${c.slug}/screen`} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm"><MonitorPlay className="size-4" /> Ecran TV</Button></a>
        <PublicQrButton slug={c.slug} name={c.name} />
        <DiplomasButton bundle={bundle} />
        <ClubPacksButton bundle={bundle} />
        <BackupButtons bundle={bundle} />
      </div>
      {c.status === "draft" && <Notice kind="warning">Competiția este „Ciornă”: pagina publică nu este vizibilă. Treci pe „Live” la start.</Notice>}
      {(computed.podiumTies.length > 0 || bundle.tieBreaks.some((t) => t.status === "open")) && tab !== "ties" && (
        <button onClick={() => setTab("ties")} className="enter flex items-center gap-3 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 px-4 py-2.5 text-left text-sm text-fuchsia-100 shadow-[0_0_30px_-10px_rgb(232_121_249)] transition hover:bg-fuchsia-500/15">
          <Vote className="size-5 text-fuchsia-300" />
          <span className="flex-1"><b>Departajare necesară</b> — {computed.podiumTies.length} egalitate(i) pe podium{bundle.tieBreaks.some((t) => t.status === "open") ? ", vot deschis pe tablete" : ""}.</span>
          <ChevronRight className="size-4" />
        </button>
      )}
      {bundle.alerts.length > 0 && tab !== "alerts" && (
        <button onClick={() => setTab("alerts")} className="alarm enter flex items-center gap-3 rounded-xl border border-rose-400/50 bg-rose-500/10 px-4 py-2.5 text-left text-sm text-rose-100">
          <Bell className="size-5 text-rose-300" />
          <span className="flex-1"><b>{bundle.alerts.length} alertă(e) de la juriu</b> — verifică intrarea de pe scenă.</span>
          <ChevronRight className="size-4" />
        </button>
      )}
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "floor", label: "Scenă", icon: <Play className="size-4" /> },
          { id: "judges", label: `Juriu${pending ? ` (${pending})` : ""}`, icon: <JuryIcon className="size-5" /> },
          { id: "results", label: `Rezultate & publicare${ready ? ` (${ready} gata)` : ""}`, icon: <TrophyIcon className="size-5" /> },
          { id: "ties", label: "Departajări", icon: <Vote className="size-4" /> },
          { id: "alerts", label: `Alerte${bundle.alerts.length ? ` (${bundle.alerts.length})` : ""}`, icon: <Bell className="size-4" /> },
          { id: "announce", label: `Anunțuri public${bundle.announcements.length ? ` (${bundle.announcements.length})` : ""}`, icon: <Megaphone className="size-4" /> },
        ]}
      />
      {tab === "floor" && <FloorTab bundle={bundle} computed={computed} run={run} busy={busy} />}
      {tab === "judges" && <SeatsPanel bundle={bundle} run={run} busy={busy} />}
      {tab === "results" && <PublishBoard bundle={bundle} computed={computed} run={run} cats={cats} />}
      {tab === "ties" && <TiesTab bundle={bundle} computed={computed} run={run} busy={busy} />}
      {tab === "alerts" && <AlertsTab bundle={bundle} run={run} />}
      {tab === "announce" && <AnnouncePanel bundle={bundle} run={run} />}
    </main>
  );
}

type Computed = ReturnType<typeof computeAll>;

function FloorTab({ bundle, computed, run, busy }: { bundle: CompetitionBundle; computed: Computed; run: Run; busy: string | null }) {
  const c = bundle.competition;
  const entries = bundle.entries;
  const active = entries.find((e) => e.id === c.active_entry_id) ?? null;
  const [q, setQ] = useState("");
  const [backup, setBackup] = useState<{ seatId: string } | null>(null);
  const [view, setView] = useState<Entry | null>(null);
  const approved = bundle.seats.filter((s) => s.status === "approved");
  const idx = active ? entries.findIndex((e) => e.id === active.id) : -1;
  const nextEntry = entries.slice(idx + 1).find((e) => ["pending", "reperform", "postponed"].includes(e.status)) ?? entries.find((e) => e.status === "pending" || e.status === "reperform");
  const prevEntry = idx > 0 ? entries[idx - 1] : null;
  const filtered = entries.filter((e) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return [e.entry_name, e.club_name, e.coach_name, String(e.start_number ?? ""), e.participants.join(" ")].some((x) => (x ?? "").toLowerCase().includes(s));
  });
  const scoresFor = (eid: string) => bundle.scores.filter((s) => s.entry_id === eid);
  const res = active ? computed.results.get(active.id) : undefined;
  const threshold = Number(c.anomaly_spread_threshold ?? 0);
  const spreadAlert = res && threshold > 0 && res.spread > threshold;

  return (
    <div className="grid gap-3 xl:grid-cols-[1.2fr_1fr]">
      <div className="flex flex-col gap-3">
        <section className={cx("glass enter relative overflow-hidden p-5", active && "stage-card", spreadAlert && "alarm border-rose-400/60")}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {active ? <LiveBadge label="Acum pe scenă" /> : <span className="text-xs font-semibold uppercase tracking-widest text-slate-500">Scena e liberă</span>}
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              {active && (
                <Button size="sm" variant="secondary" loading={busy === "clear"} title="Scena rămâne liberă (ex. pauză). Dansul revine „În așteptare”, cu notele păstrate; îl repui cu ▶." onClick={async () => (await confirmDialog(`#${active.start_number ?? "—"} ${active.entry_name} iese de pe scenă și revine „În așteptare”. Notele nu se șterg; îl repui oricând cu ▶.`, { title: "Scoți dansul de pe scenă?", confirmLabel: "Scoate de pe scenă" })) && run("setActive", { entryId: null }, "clear")}>
                  <Pause className="size-4" /> <span className="hidden sm:inline">Scoate de pe scenă</span>
                </Button>
              )}
              <Button size="sm" variant="secondary" disabled={!prevEntry} onClick={() => prevEntry && run("setActive", { entryId: prevEntry.id }, "prev")}><ChevronLeft className="size-4" /> Anterior</Button>
              <Button size="sm" disabled={!nextEntry} loading={busy === "next"} onClick={() => nextEntry && run("setActive", { entryId: nextEntry.id }, "next")}>Următorul <ChevronRight className="size-4" /></Button>
            </div>
          </div>
          {!active ? (
            <p className="text-sm text-slate-400">Nicio intrare activă. {nextEntry ? `Următorul: #${nextEntry.start_number ?? "—"} ${nextEntry.entry_name}` : ""}</p>
          ) : (
            <div key={active.id} className="enter flex flex-col gap-4">
              <div className="flex flex-wrap items-start gap-3 sm:flex-nowrap sm:gap-4">
                <div className="tabular flex min-w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] px-3 py-2 text-2xl sm:min-w-20 sm:px-4 sm:py-3 sm:text-3xl font-black text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_10px_40px_-8px_var(--accent)]">#{active.start_number ?? "—"}</div>
                <div className="min-w-0 flex-1">
                  <div className="break-words text-xl font-bold leading-tight tracking-tight text-white sm:text-2xl">{active.entry_name}</div>
                  {members(active).length > 0 && <div className="break-words text-sm text-slate-300">{members(active).join(", ")}</div>}
                  {clubCoach(active) && <div className="mt-1 text-sm text-slate-400">{clubCoach(active)}</div>}
                  <div className="text-sm font-medium text-slate-300">{categoryLabel(categoryKey(active))}</div>
                </div>
                <Badge className={ENTRY_STATUS_COLOR[active.status]}>{ENTRY_STATUS_LABEL[active.status]}</Badge>
              </div>
              <StatusButtons entry={active} run={run} />
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Note primite" value={`${res?.count ?? 0}/${approved.length}`} />
                <Stat label="Scor final" value={fmtScore(res?.final ?? null, 3)} big />
                <Stat label="Dispersie" value={fmtScore(res?.spread ?? 0, 2)} danger={!!spreadAlert} />
              </div>
              <div className="flex flex-wrap gap-2">
                {bundle.seats.map((seat) => {
                  const s = scoresFor(active.id).find((x) => x.seat_id === seat.id);
                  const on = isOnline(seat.last_seen_at);
                  return (
                    <span
                      key={seat.id}
                      className={cx(
                        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ring-1 transition-all duration-300",
                        s
                          ? s.unlocked_for_edit
                            ? "bg-amber-500/15 text-amber-200 ring-amber-400/40"
                            : "bg-emerald-500/15 text-emerald-200 ring-emerald-400/50 shadow-[0_0_18px_-4px_rgb(16_185_129/0.8)]"
                          : "bg-white/[0.04] text-slate-400 ring-white/10",
                      )}
                    >
                      {s ? <CheckCircle2 className="size-3.5" /> : <span className={cx("size-2 rounded-full", on ? "bg-emerald-400" : "bg-slate-600")} />}
                      Loc {seat.seat_number}
                      {seat.judge_name && <span className="hidden max-w-28 truncate opacity-70 sm:inline">· {seat.judge_name}</span>}
                    </span>
                  );
                })}
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => run("setEntryLock", { entryId: active.id, locked: !active.is_locked })}>
                  {active.is_locked ? <><Unlock className="size-4" /> Redeschide</> : <><Lock className="size-4" /> Închide notarea</>}
                </Button>
              </div>
              {spreadAlert && (
                <div className="flex items-center gap-3 rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-3 text-sm text-rose-100">
                  <AlertTriangle className="size-6 shrink-0 animate-pulse text-rose-300" />
                  <span><b className="uppercase tracking-wide">Anomalie de notare</b> — diferență mare între jurați ({fmtScore(res!.spread)} &gt; {fmtScore(threshold)}). Verifică notele.</span>
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm [&_td:first-child]:pl-0 [&_td:last-child]:pr-0 [&_td]:px-[3px] [&_th:first-child]:pl-0 [&_th:last-child]:pr-0 [&_th]:px-[3px] [&_th]:align-bottom [&_th]:leading-tight">
                  <thead className="text-left text-xs text-slate-400">
                    <tr>
                      <th className="py-1">Loc</th>
                      {bundle.criteria.map((cr) => <th key={cr.id} title={cr.name}>{cr.short_name || cr.name}</th>)}
                      <th>Pen.</th>
                      <th>Total</th>
                      <th className="text-right"><span className="sr-only">Acțiuni</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {bundle.seats.map((seat) => {
                      const s = scoresFor(active.id).find((x) => x.seat_id === seat.id);
                      return (
                        <tr key={seat.id} className="border-t border-white/[0.07]">
                          <td className="py-1.5">{seat.seat_number}<div className="text-xs text-slate-500">{seat.judge_name ?? "—"}</div></td>
                          {bundle.criteria.map((cr) => <td key={cr.id} className="tabular">{s ? fmtScore(s.criteria_scores[cr.id]) : "·"}</td>)}
                          <td className="tabular">{s ? fmtScore(s.penalties) : "·"}</td>
                          <td className="tabular font-semibold">
                            {s ? fmtScore(s.total_score, 3) : <span className="text-slate-500">așteaptă</span>}
                            {s?.entered_by_desk && <Badge className="ml-1 bg-white/10 text-[10px]">masă</Badge>}
                            {s?.unlocked_for_edit && <Badge className="ml-1 bg-amber-700 text-[10px]">deblocat</Badge>}
                          </td>
                          <td className="flex justify-end gap-1 py-1">
                            {s && !s.unlocked_for_edit && <Button size="sm" variant="ghost" onClick={() => run("unlockScore", { scoreId: s.id })} title="Deblochează pentru corectură"><Unlock className="size-4" /></Button>}
                            <Button size="sm" variant="ghost" className="whitespace-nowrap" title="Notă de rezervă" onClick={() => setBackup({ seatId: seat.id })}>Rezervă</Button>
                            {s && <Button size="sm" variant="ghost" className="text-rose-400" onClick={async () => (await confirmDialog("Nota acestui jurat va fi ștearsă definitiv.", { title: "Ștergi nota?", confirmLabel: "Șterge nota", danger: true })) && run("deleteScore", { scoreId: s.id })}>Șterge</Button>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
        {view && <EntryScoresModal bundle={bundle} computed={computed} entry={view} onClose={() => setView(null)} />}
        {active && backup && (
          <BackupScoreModal bundle={bundle} entry={active} seatId={backup.seatId} onClose={() => setBackup(null)} run={run} />
        )}
      </div>
      <Card title={`Ordine de intrare (${entries.length})`} actions={<div className="relative"><Search className="absolute left-2 top-2.5 size-4 text-slate-500" /><Input className="pl-8" placeholder="Caută nume, club, nr." value={q} onChange={(e) => setQ(e.target.value)} /></div>}>
        <div className="max-h-[70vh] overflow-y-auto">
          <ul className="flex flex-col">
            {filtered.slice(0, 400).map((e) => {
              const r = computed.results.get(e.id);
              return (
                <li key={e.id} className={cx("flex items-center gap-2 border-t border-white/[0.07] py-1.5 text-sm", e.id === c.active_entry_id && "bg-emerald-500/10")}>
                  <span className="tabular w-10 shrink-0 text-slate-400 sm:w-12">#{e.start_number ?? "—"}</span>
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => setView(e)} title="Vezi notele" className="line-clamp-2 break-words text-left hover:text-white hover:underline">{e.entry_name}</button>
                    <MembersLink entry={e} />
                    {clubCoach(e) && <div className="line-clamp-2 text-xs text-slate-500">{clubCoach(e)}</div>}
                    <div className="text-xs font-medium text-slate-400">{categoryLabel(categoryKey(e))}</div>
                  </div>
                  {!!r?.count && <button type="button" onClick={() => setView(e)} title="Vezi notele" className="tabular shrink-0 rounded-md px-1 text-right text-xs underline decoration-dotted underline-offset-2 hover:bg-white/10">{`${fmtScore(r.final, 2)} (${r.count})`}</button>}
                  <Badge className={ENTRY_STATUS_COLOR[e.status]}>{ENTRY_STATUS_LABEL[e.status]}</Badge>
                  {e.id !== c.active_entry_id && (
                    <Button size="sm" variant="ghost" title="Pune pe scenă" onClick={() => run("setActive", { entryId: e.id }, `act-${e.id}`)} loading={busy === `act-${e.id}`}>
                      <Play className="size-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          {filtered.length > 400 && <p className="p-2 text-xs text-slate-500">Se afișează primele 400 — folosește căutarea.</p>}
        </div>
      </Card>
    </div>
  );
}

function Stat({ label, value, big, danger }: { label: string; value: string; big?: boolean; danger?: boolean }) {
  return (
    <div className={cx("rounded-xl border bg-black/25 px-3 py-2", danger ? "border-rose-400/50 bg-rose-500/10" : "border-white/[0.08]")}>
      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className={cx("tabular font-bold", big ? "glow-text text-2xl text-white" : "text-xl", danger && "text-rose-300")}>{value}</div>
    </div>
  );
}

function StatusButtons({ entry, run }: { entry: Entry; run: Run }) {
  const set = (status: EntryStatus) => {
    if (status === "reperform") {
      return ask({
        title: "Reevoluare",
        message: <>Participantul <b className="text-white">{entry.entry_name}</b> va evolua din nou. Ce faci cu notele existente?</>,
        tone: "warning",
        choices: [
          { value: "cancel", label: "Anulează", variant: "ghost" },
          { value: "keep", label: "Păstrează notele", variant: "secondary" },
          { value: "clear", label: "Șterge notele", variant: "danger" },
        ],
      }).then((v) => v && run("setEntryStatus", { entryId: entry.id, status, clearScores: v === "clear" }, `st-${status}`));
    }
    return run("setEntryStatus", { entryId: entry.id, status }, `st-${status}`);
  };
  return (
    <div className="flex flex-wrap gap-2">
      {(["on_floor", "completed", "postponed", "dns", "reperform"] as EntryStatus[]).map((s) => (
        <Button key={s} size="sm" variant={entry.status === s ? "primary" : "secondary"} onClick={() => set(s)}>{ENTRY_STATUS_LABEL[s]}</Button>
      ))}
    </div>
  );
}

const TIER_CLS: Record<number, string> = {
  1: "bg-gradient-to-r from-[#fde68a] to-amber-500 text-black",
  2: "bg-gradient-to-r from-[#f1f5f9] to-[#94a3b8] text-black",
  3: "bg-gradient-to-r from-amber-600 to-amber-800 text-white",
};
const ROMAN_PLACE = ["", "I", "II", "III"];

function scoreTone(v: number | undefined, min: number, max: number) {
  if (v === undefined || v === null || max <= min) return "bg-white/[0.04] text-slate-300";
  const f = (v - min) / (max - min);
  return f >= 0.85 ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/25" : f >= 0.55 ? "bg-white/[0.06] text-white ring-white/10" : "bg-amber-500/15 text-amber-300 ring-amber-400/30";
}

function EntryScoresModal({ bundle, computed, entry, onClose }: { bundle: CompetitionBundle; computed: Computed; entry: Entry; onClose: () => void }) {
  const r = computed.results.get(entry.id);
  const place = computed.places.get(entry.id);
  const cat = categoryKey(entry);
  const inCat = bundle.entries.filter((e) => categoryKey(e) === cat && computed.places.has(e.id)).length;
  const seats = [...bundle.seats].sort((a, b) => a.seat_number - b.seat_number);
  const thresholds = bundle.competition.placement_mode === "thresholds";
  const label = computed.rows.find((x) => x.id === entry.id)?.placement_label ?? null;
  const tier = thresholds ? thresholdTier(label, bundle.thresholds)?.tier ?? null : place ?? null;
  const placeText = thresholds ? label : place ? `Locul ${ROMAN_PLACE[place] ?? place}` : null;
  const scores = seats.map((seat) => bundle.scores.find((x) => x.entry_id === entry.id && x.seat_id === seat.id));
  const given = scores.filter((s) => !!s);
  const avg = (f: (s: NonNullable<(typeof scores)[number]>) => number) => (given.length ? given.reduce((a, s) => a + (Number(f(s)) || 0), 0) / given.length : null);
  return (
    <Modal open onClose={onClose} wide title={<span><span className="tabular text-slate-400">#{entry.start_number ?? "—"}</span> {entry.entry_name}</span>}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {categoryLabel(cat).split(" · ").map((t, i) => (
            <span key={i} className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset", ["bg-sky-500/10 text-sky-300 ring-sky-400/25", "bg-amber-500/10 text-amber-300 ring-amber-400/25", "bg-fuchsia-500/10 text-fuchsia-300 ring-fuchsia-400/25"][i % 3])}>{t}</span>
          ))}
          {clubCoach(entry) && <span className="text-sm text-slate-400">{clubCoach(entry)}</span>}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="col-span-2 rounded-2xl sm:col-span-1 border border-white/[0.08] bg-white/[0.03] px-4 py-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Nota finală</div>
            <div className="tabular text-gradient text-4xl font-black leading-tight">{fmtScore(r?.final ?? null, 3)}</div>
          </div>
          <div className="flex flex-col items-start gap-1.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{thresholds ? "Locul după praguri" : "Locul"}</div>
            {placeText ? (
              <span className={cx("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-black sm:px-4 sm:text-base uppercase tracking-wide shadow-sm", (tier && TIER_CLS[tier]) || "bg-white/[0.08] text-white")}>
                <TrophyIcon className="size-4" /> {placeText}
              </span>
            ) : (
              <span className="text-2xl font-bold text-slate-500">—</span>
            )}
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Poziția în categorie</div>
            <div className="tabular text-2xl font-bold text-white">{place ? <>{place} <span className="text-base font-medium text-slate-400">din {inCat}</span></> : "—"}</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
              <span className="flex gap-0.5">{seats.map((s, i) => <span key={s.id} className={cx("size-2 rounded-full", scores[i] ? "bg-emerald-400" : "bg-white/15")} />)}</span>
              {r?.count ?? 0} din {seats.length} jurați au notat
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-white/[0.02]">
          <table className="w-full text-sm">
            <thead className="text-left text-[11px] uppercase tracking-wider text-slate-500">
              <tr className="border-b border-white/[0.07]">
                <th className="px-2 py-2 font-medium sm:px-3">Jurat</th>
                {bundle.criteria.map((cr) => (
                  <th key={cr.id} title={cr.name} className="px-1 py-2 text-center font-medium leading-tight">
                    {cr.short_name || cr.name}
                    <div className="hidden text-[10px] normal-case tracking-normal text-slate-600 sm:block">max {fmtScore(cr.max_score)}</div>
                  </th>
                ))}
                <th className="px-1 py-2 text-center font-medium">Pen.</th>
                <th className="px-2 py-2 text-right font-medium sm:px-3">Total</th>
              </tr>
            </thead>
            <tbody>
              {seats.map((seat, i) => {
                const s = scores[i];
                return (
                  <tr key={seat.id} className="border-b border-white/[0.05] last:border-0">
                    <td className="px-2 py-2 sm:px-3">
                      <div className="flex items-center gap-2">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-xs font-bold text-white">{seat.seat_number}</span>
                        <span className="hidden min-w-0 truncate text-slate-200 sm:inline">{seat.judge_name ?? "—"}</span>
                      </div>
                    </td>
                    {bundle.criteria.map((cr) => {
                      const v = s?.criteria_scores[cr.id];
                      return (
                        <td key={cr.id} className="px-1 py-2 text-center">
                          <span className={cx("tabular inline-block min-w-8 rounded-lg px-1 py-1 text-xs font-semibold sm:min-w-9 sm:px-1.5 sm:text-sm ring-1 ring-inset", s ? scoreTone(v, cr.min_score, cr.max_score) : "text-slate-600 ring-transparent")}>{s ? fmtScore(v) : "·"}</span>
                        </td>
                      );
                    })}
                    <td className={cx("tabular px-1 py-2 text-center", s?.penalties ? "font-semibold text-rose-300" : "text-slate-500")}>{s ? fmtScore(s.penalties) : "·"}</td>
                    <td className="px-2 py-2 text-right sm:px-3">
                      {s ? (
                        <span className="inline-flex items-center gap-1">
                          {s.entered_by_desk && <span className="hidden sm:inline"><Badge className="bg-white/10 text-[10px]">masă</Badge></span>}
                          <span className="tabular text-base font-bold text-white">{fmtScore(s.total_score, 3)}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">fără notă</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {given.length > 1 && (
              <tfoot className="bg-white/[0.03] text-xs text-slate-400">
                <tr>
                  <td className="px-2 py-2 font-medium sm:px-3">Media</td>
                  {bundle.criteria.map((cr) => <td key={cr.id} className="tabular px-1 py-2 text-center">{fmtScore(avg((s) => s.criteria_scores[cr.id]), 2)}</td>)}
                  <td className="tabular px-1 py-2 text-center">{fmtScore(avg((s) => s.penalties), 2)}</td>
                  <td className="tabular px-2 py-2 text-right font-semibold text-slate-200 sm:px-3">{fmtScore(avg((s) => s.total_score), 3)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-slate-500"><Lock className="size-3.5" /> Doar pentru Masa tehnică. Publicul nu vede notele până la publicare.</p>
      </div>
    </Modal>
  );
}

function BackupScoreModal({ bundle, entry, seatId, onClose, run }: { bundle: CompetitionBundle; entry: Entry; seatId: string; onClose: () => void; run: Run }) {
  const existing = bundle.scores.find((s) => s.entry_id === entry.id && s.seat_id === seatId);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(bundle.criteria.map((c) => [c.id, existing ? String(existing.criteria_scores[c.id] ?? "") : ""])),
  );
  const [pen, setPen] = useState(existing ? String(existing.penalties) : "0");
  const nums = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, parseFloat(v.replace(",", "."))]));
  const seat = bundle.seats.find((s) => s.id === seatId);
  return (
    <Modal open onClose={onClose} title={`Notă de rezervă — loc ${seat?.seat_number}`}>
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-400">#{entry.start_number ?? "—"} {entry.entry_name}</p>
        {bundle.criteria.map((c) => (
          <label key={c.id} className="flex items-center gap-2 text-sm">
            <span className="flex-1">{c.name} <span className="text-xs text-slate-500">({fmtScore(c.min_score)}–{fmtScore(c.max_score)})</span></span>
            <Input className="w-28" inputMode="decimal" value={values[c.id]} onChange={(e) => setValues({ ...values, [c.id]: e.target.value })} />
          </label>
        ))}
        <label className="flex items-center gap-2 text-sm">
          <span className="flex-1">Penalizări</span>
          <Input className="w-28" inputMode="decimal" value={pen} onChange={(e) => setPen(e.target.value)} />
        </label>
        <div className="text-right text-lg font-bold">Total: {fmtScore(judgeTotal(bundle.criteria, nums, parseFloat(pen.replace(",", ".")) || 0), 3)}</div>
        <Button onClick={async () => { const r = await run("backupScore", { entryId: entry.id, seatId, criteria_scores: nums, penalties: parseFloat(pen.replace(",", ".")) || 0 }); if (r) onClose(); }}>Salvează nota</Button>
      </div>
    </Modal>
  );
}

function TiesTab({ bundle, computed, run, busy }: { bundle: CompetitionBundle; computed: Computed; run: Run; busy: string | null }) {
  const byId = new Map(bundle.entries.map((e) => [e.id, e]));
  const name = (id: string) => { const e = byId.get(id); return e ? `#${e.start_number ?? "—"} ${e.entry_name}` : id; };
  const awardTies = bundle.awards
    .map((a) => ({ a, r: computeAward(a, bundle.entries, computed.results, computed.cascade, bundle.tieBreaks) }))
    .filter((x) => x.r.tie);
  const open = bundle.tieBreaks.filter((t) => t.status === "open");
  const resolved = bundle.tieBreaks.filter((t) => t.status === "resolved");
  const approved = bundle.seats.filter((s) => s.status === "approved").length;
  const hasOpen = (key: string) => open.some((t) => t.category_key === key);
  const cascadeNames = computed.cascade.map((id) => bundle.criteria.find((c) => c.id === id)?.name).filter(Boolean);
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="Egalități detectate">
        <p className="mb-2 text-xs text-slate-400">Cascada de criterii aplicată automat: {cascadeNames.length ? cascadeNames.join(" → ") : "neconfigurată (setează în Administrare)"}. Rămân aici doar egalitățile perfecte.</p>
        {computed.podiumTies.length === 0 && awardTies.length === 0 && <p className="text-sm text-slate-500">Nicio egalitate pe podium sau la premii.</p>}
        {computed.podiumTies.map((t) => (
          <div key={t.categoryKey + t.place} className="mb-2 rounded-lg border border-white/[0.07] p-2 text-sm">
            <div className="font-semibold">{categoryLabel(t.categoryKey)} — locul {t.place}</div>
            <ul className="text-slate-300">{t.entryIds.map((id) => <li key={id}>{name(id)}</li>)}</ul>
            <Button size="sm" className="mt-1" disabled={hasOpen(t.categoryKey)} onClick={() => run("openTieBreak", { categoryKey: t.categoryKey, candidateEntryIds: t.entryIds })}><Vote className="size-4" /> Vot pe tablete</Button>
          </div>
        ))}
        {awardTies.map(({ a, r }) => (
          <div key={a.id} className="mb-2 rounded-lg border border-white/[0.07] p-2 text-sm">
            <div className="font-semibold">Premiu: {a.name}</div>
            <ul className="text-slate-300">{r.tie!.map((id) => <li key={id}>{name(id)}</li>)}</ul>
            <Button size="sm" className="mt-1" disabled={hasOpen(`award:${a.id}`)} onClick={() => run("openTieBreak", { categoryKey: `award:${a.id}`, specialAwardId: a.id, candidateEntryIds: r.tie })}><Vote className="size-4" /> Vot pe tablete</Button>
          </div>
        ))}
      </Card>
      <Card title="Voturi în desfășurare">
        {open.length === 0 && <p className="text-sm text-slate-500">Niciun vot deschis.</p>}
        {open.map((t) => {
          const votes = Object.values(t.votes ?? {});
          return (
            <div key={t.id} className="mb-2 rounded-lg border border-white/[0.07] p-2 text-sm">
              <div className="font-semibold">{t.special_award_id ? `Premiu: ${bundle.awards.find((a) => a.id === t.special_award_id)?.name}` : categoryLabel(t.category_key)}</div>
              <div className="text-xs text-slate-400">Voturi: {votes.length}/{approved}</div>
              <ul className="my-1">
                {t.candidate_entry_ids.map((id) => (
                  <li key={id} className="flex items-center gap-2">
                    <span className="flex-1">{name(id)}</span>
                    <b>{votes.filter((v) => v === id).length}</b>
                    <Button size="sm" variant="ghost" onClick={async () => (await confirmDialog(<>Câștigătorul departajării va fi <b className="text-white">{name(id)}</b>.</>, { title: "Desemnezi manual câștigătorul?", confirmLabel: "Desemnează" })) && run("resolveTieBreak", { tieBreakId: t.id, winnerEntryId: id })}>Alege</Button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <Button size="sm" variant="success" loading={busy === "resolveTieBreak"} onClick={() => run("resolveTieBreak", { tieBreakId: t.id })}>Închide votul</Button>
                <Button size="sm" variant="ghost" onClick={() => run("deleteTieBreak", { tieBreakId: t.id })}>Anulează</Button>
              </div>
            </div>
          );
        })}
        {resolved.length > 0 && (
          <>
            <h3 className="mt-3 text-sm font-semibold text-slate-300">Rezolvate</h3>
            {resolved.map((t) => (
              <div key={t.id} className="flex items-center gap-2 border-t border-white/[0.07] py-1 text-sm">
                <span className="flex-1">{t.special_award_id ? bundle.awards.find((a) => a.id === t.special_award_id)?.name : categoryLabel(t.category_key)}: <b>{t.winner_entry_id ? name(t.winner_entry_id) : "—"}</b></span>
                <Button size="sm" variant="ghost" onClick={async () => (await confirmDialog("Voturile deja exprimate se pierd.", { title: "Anulezi departajarea?", confirmLabel: "Anulează departajarea", danger: true })) && run("deleteTieBreak", { tieBreakId: t.id })}>Anulează</Button>
              </div>
            ))}
          </>
        )}
      </Card>
    </div>
  );
}

function AlertsTab({ bundle, run }: { bundle: CompetitionBundle; run: Run }) {
  const byId = new Map(bundle.entries.map((e) => [e.id, e]));
  const seatNo = new Map(bundle.seats.map((s) => [s.id, s.seat_number]));
  return (
    <Card title="Alerte de la juriu">
      {bundle.alerts.length === 0 ? <p className="text-sm text-slate-500">Nicio alertă activă.</p> : (
        <ul>
          {bundle.alerts.map((a) => (
            <li key={a.id} className="flex items-center gap-3 border-t border-white/[0.07] py-2 text-sm">
              <AlertTriangle className="size-5 text-amber-400" />
              <div className="flex-1">
                <div><b>Loc {seatNo.get(a.seat_id ?? "") ?? "?"}</b> — intrare greșită{a.entry_id ? ` (afișat: ${byId.get(a.entry_id)?.entry_name ?? "?"})` : ""}</div>
                {a.message && <div className="text-slate-300">„{a.message}”</div>}
                <div className="text-xs text-slate-500">{new Date(a.created_at).toLocaleTimeString("ro-RO", { timeZone: "Europe/Bucharest" })}</div>
              </div>
              <Button size="sm" variant="secondary" onClick={() => run("resolveAlert", { alertId: a.id })}>Rezolvat</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
