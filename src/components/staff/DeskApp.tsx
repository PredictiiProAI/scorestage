"use client";

import { AlertTriangle, Bell, ChevronLeft, ChevronRight, ExternalLink, Lock, MonitorPlay, Play, Search, Trophy, Unlock, Users, Vote, Wifi } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { categoryKey, categoryLabel, computeAll, computeAward, judgeTotal } from "@/lib/scoring";
import { COMPETITION_STATUS_LABEL, ENTRY_STATUS_COLOR, ENTRY_STATUS_LABEL, VISIBILITY_LABEL, fmtScore } from "@/lib/labels";
import type { CompetitionBundle, Entry, EntryStatus, Visibility } from "@/lib/types";
import { LogoutButton, StaffGate } from "../StaffGate";
import { Badge, Button, Card, Input, Modal, Notice, Select, Spinner, Tabs, cx } from "../ui";
import { CompetitionPicker, useCompetitionList } from "./CompetitionPicker";
import { SeatsPanel } from "./SeatsPanel";
import { useAction, useBundle } from "./useBundle";

type Tab = "floor" | "judges" | "results" | "ties" | "alerts";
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
  const { run, busy, error: actError } = useAction(cid, reload);
  const [tab, setTab] = useState<Tab>("floor");

  return (
    <div className="flex flex-1 flex-col" style={{ ["--accent" as string]: bundle?.competition.accent_color ?? "#7c3aed" }}>
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-4 py-2">
        <Link href="/" className="font-bold">ScoreStage</Link>
        <span className="text-slate-500">/ Masa tehnică</span>
        {list && list.length > 1 && <CompetitionPicker list={list} value={cid} onChange={setCid} />}
        <span className={cx("ml-auto flex items-center gap-1 text-xs", connected ? "text-emerald-400" : "text-slate-500")}>
          <Wifi className="size-4" /> {connected ? "Realtime" : "Polling"}
        </span>
        <LogoutButton onClick={logout} />
      </header>
      {!cid ? (
        <p className="p-6 text-slate-400">{list?.length === 0 ? "Nu există competiții. Creează una în Administrare." : "Alege o competiție."}</p>
      ) : !bundle ? (
        <Spinner label={error || undefined} />
      ) : (
        <DeskBody bundle={bundle} run={run} busy={busy} error={actError} tab={tab} setTab={setTab} />
      )}
    </div>
  );
}

function DeskBody({ bundle, run, busy, error, tab, setTab }: { bundle: CompetitionBundle; run: Run; busy: string | null; error: string; tab: Tab; setTab: (t: Tab) => void }) {
  const c = bundle.competition;
  const computed = useMemo(
    () => computeAll(c, bundle.criteria, bundle.thresholds, bundle.entries, bundle.scores, bundle.tieBreaks),
    [c, bundle],
  );
  const pending = bundle.seats.filter((s) => s.status === "pending").length;
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-bold">{c.name}</h1>
        <Select value={c.status} onChange={(e) => run("setCompetitionStatus", { status: e.target.value })} className="w-auto">
          {(["draft", "live", "completed"] as const).map((s) => <option key={s} value={s}>{COMPETITION_STATUS_LABEL[s]}</option>)}
        </Select>
        <a href={`/e/${c.slug}`} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm"><ExternalLink className="size-4" /> Pagina publică</Button></a>
        <a href={`/e/${c.slug}/screen`} target="_blank" rel="noreferrer"><Button variant="secondary" size="sm"><MonitorPlay className="size-4" /> Ecran TV</Button></a>
      </div>
      {c.status === "draft" && <Notice kind="warning">Competiția este „Ciornă”: pagina publică nu este vizibilă. Treci pe „Live” la start.</Notice>}
      {error && <Notice kind="error">{error}</Notice>}
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "floor", label: "Scenă", icon: <Play className="size-4" /> },
          { id: "judges", label: `Juriu${pending ? ` (${pending})` : ""}`, icon: <Users className="size-4" /> },
          { id: "results", label: "Rezultate & publicare", icon: <Trophy className="size-4" /> },
          { id: "ties", label: "Departajări", icon: <Vote className="size-4" /> },
          { id: "alerts", label: `Alerte${bundle.alerts.length ? ` (${bundle.alerts.length})` : ""}`, icon: <Bell className="size-4" /> },
        ]}
      />
      {tab === "floor" && <FloorTab bundle={bundle} computed={computed} run={run} busy={busy} />}
      {tab === "judges" && <SeatsPanel bundle={bundle} run={run} busy={busy} />}
      {tab === "results" && <ResultsTab bundle={bundle} computed={computed} run={run} />}
      {tab === "ties" && <TiesTab bundle={bundle} computed={computed} run={run} busy={busy} />}
      {tab === "alerts" && <AlertsTab bundle={bundle} run={run} />}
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
  const approved = bundle.seats.filter((s) => s.status === "approved");
  const idx = active ? entries.findIndex((e) => e.id === active.id) : -1;
  const nextEntry = entries.slice(idx + 1).find((e) => ["pending", "reperform", "postponed"].includes(e.status)) ?? entries.find((e) => e.status === "pending" || e.status === "reperform");
  const prevEntry = idx > 0 ? entries[idx - 1] : null;
  const filtered = entries.filter((e) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return [e.entry_name, e.club_name, String(e.start_number ?? ""), e.participants.join(" ")].some((x) => (x ?? "").toLowerCase().includes(s));
  });
  const scoresFor = (eid: string) => bundle.scores.filter((s) => s.entry_id === eid);
  const res = active ? computed.results.get(active.id) : undefined;
  const threshold = Number(c.anomaly_spread_threshold ?? 0);
  const spreadAlert = res && threshold > 0 && res.spread > threshold;

  return (
    <div className="grid gap-3 xl:grid-cols-[1.2fr_1fr]">
      <div className="flex flex-col gap-3">
        <Card
          title="Pe scenă acum"
          actions={
            <>
              <Button size="sm" variant="secondary" disabled={!prevEntry} onClick={() => prevEntry && run("setActive", { entryId: prevEntry.id }, "prev")}><ChevronLeft className="size-4" /> Anterior</Button>
              <Button size="sm" disabled={!nextEntry} loading={busy === "next"} onClick={() => nextEntry && run("setActive", { entryId: nextEntry.id }, "next")}>Următorul <ChevronRight className="size-4" /></Button>
            </>
          }
        >
          {!active ? (
            <p className="text-sm text-slate-400">Nicio intrare activă. {nextEntry ? `Următorul: #${nextEntry.start_number ?? "—"} ${nextEntry.entry_name}` : ""}</p>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="tabular rounded-lg bg-[var(--accent)] px-3 py-2 text-2xl font-black text-white">#{active.start_number ?? "—"}</div>
                <div className="min-w-0 flex-1">
                  <div className="text-lg font-bold">{active.entry_name}</div>
                  <div className="text-sm text-slate-400">{[active.club_name, categoryLabel(categoryKey(active))].filter(Boolean).join(" · ")}</div>
                </div>
                <Badge className={ENTRY_STATUS_COLOR[active.status]}>{ENTRY_STATUS_LABEL[active.status]}</Badge>
              </div>
              <StatusButtons entry={active} run={run} />
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <span>Note: <b>{res?.count ?? 0}/{approved.length}</b></span>
                <span>Final: <b className="tabular text-lg">{fmtScore(res?.final ?? null, 3)}</b></span>
                <span>Dispersie: <b className={spreadAlert ? "text-rose-400" : ""}>{fmtScore(res?.spread ?? 0, 2)}</b></span>
                <Button size="sm" variant="ghost" onClick={() => run("setEntryLock", { entryId: active.id, locked: !active.is_locked })}>
                  {active.is_locked ? <><Unlock className="size-4" /> Redeschide</> : <><Lock className="size-4" /> Închide notarea</>}
                </Button>
              </div>
              {spreadAlert && <Notice kind="error"><span className="flex items-center gap-2"><AlertTriangle className="size-4" /> Diferență mare între jurați ({fmtScore(res!.spread)} &gt; {fmtScore(threshold)}). Verifică notele.</span></Notice>}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-slate-400">
                    <tr>
                      <th className="py-1">Loc</th>
                      {bundle.criteria.map((cr) => <th key={cr.id} title={cr.name}>{cr.short_name || cr.name}</th>)}
                      <th>Pen.</th>
                      <th>Total</th>
                      <th className="text-right">Acțiuni</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bundle.seats.map((seat) => {
                      const s = scoresFor(active.id).find((x) => x.seat_id === seat.id);
                      return (
                        <tr key={seat.id} className="border-t border-slate-800">
                          <td className="py-1.5">{seat.seat_number}<div className="text-xs text-slate-500">{seat.judge_name ?? "—"}</div></td>
                          {bundle.criteria.map((cr) => <td key={cr.id} className="tabular">{s ? fmtScore(s.criteria_scores[cr.id]) : "·"}</td>)}
                          <td className="tabular">{s ? fmtScore(s.penalties) : "·"}</td>
                          <td className="tabular font-semibold">
                            {s ? fmtScore(s.total_score, 3) : <span className="text-slate-500">așteaptă</span>}
                            {s?.entered_by_desk && <Badge className="ml-1 bg-slate-700 text-[10px]">masă</Badge>}
                            {s?.unlocked_for_edit && <Badge className="ml-1 bg-amber-700 text-[10px]">deblocat</Badge>}
                          </td>
                          <td className="flex justify-end gap-1 py-1">
                            {s && !s.unlocked_for_edit && <Button size="sm" variant="ghost" onClick={() => run("unlockScore", { scoreId: s.id })} title="Deblochează pentru corectură"><Unlock className="size-4" /></Button>}
                            <Button size="sm" variant="ghost" onClick={() => setBackup({ seatId: seat.id })}>Notă de rezervă</Button>
                            {s && <Button size="sm" variant="ghost" className="text-rose-400" onClick={() => confirm("Ștergi această notă?") && run("deleteScore", { scoreId: s.id })}>Șterge</Button>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Card>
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
                <li key={e.id} className={cx("flex items-center gap-2 border-t border-slate-800 py-1.5 text-sm", e.id === c.active_entry_id && "bg-emerald-950/40")}>
                  <span className="tabular w-12 text-slate-400">#{e.start_number ?? "—"}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{e.entry_name}</div>
                    <div className="truncate text-xs text-slate-500">{categoryLabel(categoryKey(e))}</div>
                  </div>
                  <span className="tabular w-14 text-right text-xs">{r?.count ? `${fmtScore(r.final, 2)} (${r.count})` : ""}</span>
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

function StatusButtons({ entry, run }: { entry: Entry; run: Run }) {
  const set = (status: EntryStatus) => {
    if (status === "reperform") {
      const clear = confirm("Reevoluare: ștergi notele existente pentru această intrare? (OK = șterge, Anulează = păstrează)");
      return run("setEntryStatus", { entryId: entry.id, status, clearScores: clear }, `st-${status}`);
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

function ResultsTab({ bundle, computed, run }: { bundle: CompetitionBundle; computed: Computed; run: Run }) {
  const c = bundle.competition;
  const visOf = (k: string): Visibility => bundle.visibility.find((v) => categoryKey(v) === k)?.visibility ?? "live_only";
  const byId = new Map(bundle.entries.map((e) => [e.id, e]));
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Card title="Premii speciale" className="lg:col-span-2">
        {bundle.awards.length === 0 ? <p className="text-sm text-slate-400">Nu există premii speciale configurate.</p> : (
          <div className="grid gap-2 md:grid-cols-2">
            {bundle.awards.map((a) => {
              const r = computeAward(a, bundle.entries, computed.results, computed.cascade, bundle.tieBreaks);
              return (
                <div key={a.id} className="rounded-lg border border-slate-800 p-3">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 font-semibold">{a.name} {a.prize_label && <span className="text-xs text-slate-400">· {a.prize_label}</span>}</div>
                    <Button size="sm" variant={a.is_published ? "success" : "secondary"} onClick={() => run("publishAward", { awardId: a.id, published: !a.is_published })}>
                      {a.is_published ? "Publicat" : "Publică"}
                    </Button>
                  </div>
                  <ol className="mt-2 text-sm">
                    {r.winners.map((id, i) => <li key={id}>{i + 1}. {byId.get(id)?.entry_name} <span className="text-slate-500">({fmtScore(computed.results.get(id)?.final ?? null, 3)})</span></li>)}
                  </ol>
                  {r.tie && <Notice kind="warning">Egalitate între {r.tie.length} candidați — vezi „Departajări”.</Notice>}
                </div>
              );
            })}
          </div>
        )}
      </Card>
      {computed.categories.map((k) => {
        const list = bundle.entries
          .filter((e) => categoryKey(e) === k && computed.places.has(e.id))
          .sort((a, b) => (computed.places.get(a.id)! - computed.places.get(b.id)!));
        const total = bundle.entries.filter((e) => categoryKey(e) === k).length;
        const vis = visOf(k);
        const [age_group, level, format] = k.split("|");
        return (
          <Card
            key={k}
            title={<span>{categoryLabel(k)} <span className="text-xs font-normal text-slate-400">({list.length}/{total} notați)</span></span>}
            actions={
              <div className="flex gap-1">
                {(["live_only", "desk_ready", "published"] as Visibility[]).map((v) => (
                  <Button key={v} size="sm" variant={vis === v ? (v === "published" ? "success" : "primary") : "secondary"} onClick={() => run("setVisibility", { age_group, level, format, visibility: v })}>
                    {VISIBILITY_LABEL[v]}
                  </Button>
                ))}
              </div>
            }
          >
            <table className="w-full text-sm">
              <tbody>
                {list.slice(0, 50).map((e) => {
                  const row = computed.rows.find((r) => r.id === e.id);
                  return (
                    <tr key={e.id} className="border-t border-slate-800">
                      <td className="w-10 py-1 font-bold">{computed.places.get(e.id)}</td>
                      <td>#{e.start_number ?? "—"} {e.entry_name}</td>
                      <td className="tabular text-right">{fmtScore(row?.final_score ?? null, 3)}</td>
                      {c.placement_mode === "thresholds" && <td className="pl-2 text-right text-xs">{row?.placement_label ?? "—"}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {list.length === 0 && <p className="text-sm text-slate-500">Nicio notă încă.</p>}
          </Card>
        );
      })}
    </div>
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
          <div key={t.categoryKey + t.place} className="mb-2 rounded-lg border border-slate-800 p-2 text-sm">
            <div className="font-semibold">{categoryLabel(t.categoryKey)} — locul {t.place}</div>
            <ul className="text-slate-300">{t.entryIds.map((id) => <li key={id}>{name(id)}</li>)}</ul>
            <Button size="sm" className="mt-1" disabled={hasOpen(t.categoryKey)} onClick={() => run("openTieBreak", { categoryKey: t.categoryKey, candidateEntryIds: t.entryIds })}><Vote className="size-4" /> Vot pe tablete</Button>
          </div>
        ))}
        {awardTies.map(({ a, r }) => (
          <div key={a.id} className="mb-2 rounded-lg border border-slate-800 p-2 text-sm">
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
            <div key={t.id} className="mb-2 rounded-lg border border-slate-800 p-2 text-sm">
              <div className="font-semibold">{t.special_award_id ? `Premiu: ${bundle.awards.find((a) => a.id === t.special_award_id)?.name}` : categoryLabel(t.category_key)}</div>
              <div className="text-xs text-slate-400">Voturi: {votes.length}/{approved}</div>
              <ul className="my-1">
                {t.candidate_entry_ids.map((id) => (
                  <li key={id} className="flex items-center gap-2">
                    <span className="flex-1">{name(id)}</span>
                    <b>{votes.filter((v) => v === id).length}</b>
                    <Button size="sm" variant="ghost" onClick={() => confirm(`Desemnezi manual câștigător: ${name(id)}?`) && run("resolveTieBreak", { tieBreakId: t.id, winnerEntryId: id })}>Alege</Button>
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
              <div key={t.id} className="flex items-center gap-2 border-t border-slate-800 py-1 text-sm">
                <span className="flex-1">{t.special_award_id ? bundle.awards.find((a) => a.id === t.special_award_id)?.name : categoryLabel(t.category_key)}: <b>{t.winner_entry_id ? name(t.winner_entry_id) : "—"}</b></span>
                <Button size="sm" variant="ghost" onClick={() => confirm("Anulezi această departajare?") && run("deleteTieBreak", { tieBreakId: t.id })}>Anulează</Button>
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
            <li key={a.id} className="flex items-center gap-3 border-t border-slate-800 py-2 text-sm">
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
