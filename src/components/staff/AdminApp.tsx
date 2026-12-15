"use client";

import { PublicQrButton } from "../PublicQr";
import { BarChart3, ClipboardList, Cog, FlaskConical, ListOrdered, MonitorPlay, Plus, RotateCcw, Ruler, Trash2, Users, Eye, QrCode } from "lucide-react";
import { JuryIcon, MedalIcon } from "../DanceIcons";
import Link from "next/link";
import { useState } from "react";
import { staffApi } from "@/lib/client/api";
import { COMPETITION_STATUS_LABEL, fmtDate } from "@/lib/labels";
import type { CompetitionBundle } from "@/lib/types";
import { AssistantButton } from "../assistant/AssistantButton";
import { GuideButton } from "../guide/GuideButton";
import { LogoutButton, StaffGate, type StaffInfo } from "../StaffGate";
import { Badge, Button, Card, LiveBadge, Notice, Spinner, Tabs, TopBar, confirmDialog, cx } from "../ui";
import { CompetitionForm } from "./CompetitionForm";
import { BackupButtons } from "./BackupButtons";
import { ClubPacksButton, DiplomasButton } from "./DiplomasButton";
import { RulebookImport } from "./RulebookImport";
import { useCompetitionList } from "./CompetitionPicker";
import { EntriesPanel } from "./EntriesPanel";
import { AwardsEditor, CriteriaEditor, ThresholdsEditor } from "./RulesEditors";
import { SeatsPanel } from "./SeatsPanel";
import { useAction, useBundle } from "./useBundle";
import { DeletedCompetitions, RecoveryPanel } from "./RecoveryPanel";
import { TrafficPanel } from "./TrafficPanel";

type Tab = "settings" | "criteria" | "thresholds" | "awards" | "judges" | "entries" | "traffic";

export function AdminApp() {
  return <StaffGate title="Administrare">{(staff, logout) => <Admin staff={staff} logout={logout} />}</StaffGate>;
}

function Admin({ staff, logout }: { staff: StaffInfo; logout: () => void }) {
  const [reloadKey, setReloadKey] = useState(0);
  const list = useCompetitionList(reloadKey);
  const [cid, setCidState] = useState<string | null>(
    () => staff.competitionId ?? (typeof window === "undefined" ? null : localStorage.getItem("ss_desk_cid")),
  );
  const setCid = (id: string | null) => {
    if (id) localStorage.setItem("ss_desk_cid", id);
    setCidState(id);
  };
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isSuper = staff.role === "super";
  const active = list && cid && !list.some((c) => c.id === cid) ? null : cid;

  const sample = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await staffApi<{ competition: { id: string } }>("createSample");
      setReloadKey((k) => k + 1);
      setCid(r.competition.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col">
      <TopBar crumb="Administrare">
        <Badge className={isSuper ? "bg-violet-500/15 text-violet-200 ring-violet-400/30" : "bg-cyan-500/15 text-cyan-200 ring-cyan-400/30"}>{isSuper ? "Super admin" : "Organizator"}</Badge>
        <Link href="/desk" aria-label="Masa tehnică" title="Masa tehnică"><Button size="sm" variant="secondary"><MonitorPlay className="size-4" /> <span className="hidden sm:inline">Masa tehnică</span></Button></Link>
        <AssistantButton mode="staff" competitionId={active} />
        <GuideButton parts={["admin", "masa", "juriu", "departajare"]} />
        <LogoutButton onClick={logout} />
      </TopBar>
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
        {isSuper && (
          <aside className="glass enter flex w-full flex-col gap-2 self-start p-3 lg:sticky lg:top-20 lg:w-72">
            <div className="px-1 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Competiții</div>
            <Button onClick={() => { setCreating(true); setCid(null); }}><Plus className="size-4" /> Competiție nouă</Button>
            <Button variant="secondary" loading={busy} onClick={sample} title="Opțional — date demonstrative"><FlaskConical className="size-4" /> Încarcă eveniment demo</Button>
            {error && <Notice kind="error">{error}</Notice>}
            {!list ? <Spinner /> : list.length === 0 ? <p className="text-sm text-slate-500">Nicio competiție încă.</p> : (
              <ul className="flex flex-col gap-1">
                {list.map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => { setCid(c.id); setCreating(false); }}
                      className={cx("w-full rounded-xl border px-3 py-2.5 text-left text-sm transition-all duration-200 active:scale-[0.98]", cid === c.id ? "border-white/15 bg-white/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]" : "border-transparent hover:border-white/10 hover:bg-white/[0.04]")}
                    >
                      <div className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ background: c.accent_color, boxShadow: `0 0 10px ${c.accent_color}` }} />
                        <span className="flex-1 truncate font-medium">{c.name}</span>
                      </div>
                      <div className="text-xs text-slate-500">{COMPETITION_STATUS_LABEL[c.status]} · {fmtDate(c.event_date)}</div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <DeletedCompetitions key={reloadKey} onRestored={(id) => { setReloadKey((k) => k + 1); setCid(id); }} />
          </aside>
        )}
        <section className="min-w-0 flex-1">
          {creating ? (
            <Card title="Competiție nouă" actions={<RulebookImport onApplied={(id) => { setCreating(false); setReloadKey((k) => k + 1); setCid(id); }} />}>
              <CompetitionForm
                onSaved={(id) => { setCreating(false); setReloadKey((k) => k + 1); setCid(id); }}
              />
            </Card>
          ) : active ? (
            <CompetitionAdmin
              key={active}
              cid={active}
              isSuper={isSuper}
              onChanged={() => setReloadKey((k) => k + 1)}
              onDeleted={() => { setCid(null); setReloadKey((k) => k + 1); }}
            />
          ) : (
            <div className="glass enter flex flex-col items-center gap-3 border-dashed p-10 text-center text-slate-400">
              Alege o competiție din listă sau creează una nouă. Fiecare competiție are propriile criterii, scale, reguli de clasare și premii.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function CompetitionAdmin({ cid, isSuper, onChanged, onDeleted }: { cid: string; isSuper: boolean; onChanged: () => void; onDeleted: () => void }) {
  const { bundle, error, reload } = useBundle(cid);
  const { run, busy } = useAction(cid, reload);
  const [tab, setTab] = useState<Tab>("settings");
  if (!bundle) return error ? <Notice kind="error">{error}</Notice> : <Spinner />;
  const c = bundle.competition;
  return (
    <div className="flex flex-col gap-3" style={{ ["--accent" as string]: c.accent_color }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="size-3 rounded-full" style={{ background: c.accent_color, boxShadow: `0 0 14px ${c.accent_color}` }} />
        <h1 className="mr-auto text-2xl font-bold tracking-tight text-white">{c.name}</h1>
        {c.status === "live" ? <LiveBadge /> : <Badge>{COMPETITION_STATUS_LABEL[c.status]}</Badge>}
        <a href={`/e/${c.slug}`} target="_blank" rel="noreferrer" className="rounded-lg bg-white/[0.05] px-2.5 py-1 font-mono text-xs text-cyan-300 ring-1 ring-white/10 transition hover:bg-white/10">/e/{c.slug}</a>
        <PublicQrButton slug={c.slug} name={c.name} />
        <DiplomasButton bundle={bundle} />
        <ClubPacksButton bundle={bundle} />
        <BackupButtons bundle={bundle} />
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "settings", label: "Setări", icon: <Cog className="size-4" /> },
          { id: "criteria", label: `Criterii (${bundle.criteria.length})`, icon: <Ruler className="size-4" /> },
          { id: "thresholds", label: "Clasare", icon: <ListOrdered className="size-4" /> },
          { id: "awards", label: `Premii speciale (${bundle.awards.length})`, icon: <MedalIcon className="size-5" /> },
          { id: "judges", label: "Juriu", icon: <JuryIcon className="size-5" /> },
          { id: "entries", label: `Participanți (${bundle.entries.length})`, icon: <ClipboardList className="size-4" /> },
          { id: "traffic", label: "Trafic", icon: <BarChart3 className="size-4" /> },
        ]}
      />
      {tab === "settings" && (
        <div key="settings" className="flex flex-col gap-3">
          <Card title="Setări competiție" actions={<RulebookImport bundle={bundle} onApplied={() => { reload(); onChanged(); }} />}>
            <CompetitionForm key={[c.id, bundle.criteria.length, c.name, c.event_date, c.location, c.num_judges, c.scoring_formula, c.placement_mode, c.anomaly_spread_threshold].join("|")} initial={c} criteria={bundle.criteria} onSaved={() => { reload(); onChanged(); }} />
          </Card>
          <Card title={<span className="flex items-center gap-2"><Eye className="size-4" /> Notele pe pagina publică</span>}>
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-sm text-slate-300">
                {c.public_scores
                  ? "Afișate: la dansurile și categoriile publicate, publicul și ecranul TV văd locul și nota."
                  : "Ascunse: la dansurile și categoriile publicate, publicul și ecranul TV văd doar locul, fără nicio notă."}
              </p>
              <Button
                variant={c.public_scores ? "secondary" : "primary"}
                loading={busy === "setPublicScores"}
                onClick={async () =>
                  c.public_scores
                    ? run("setPublicScores", { enabled: false })
                    : (await confirmDialog("Publicul și ecranul TV vor vedea nota finală și notele juraților la toate dansurile publicate.", { title: "Afișezi notele public?", confirmLabel: "Afișează" })) && run("setPublicScores", { enabled: true })
                }
              >
                {c.public_scores ? "Ascunde notele" : "Afișează notele"}
              </Button>
            </div>
          </Card>
          <Card title={<span className="flex items-center gap-2"><QrCode className="size-4" /> Cod QR pe ecranul TV</span>}>
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-sm text-slate-300">
                {c.screen_qr
                  ? "Afișat: ecranul TV arată codul QR „Rezultate pe telefon”, care deschide pagina publică a galei."
                  : "Ascuns: ecranul TV nu arată niciun cod QR către pagina publică."}
              </p>
              <Button variant={c.screen_qr ? "secondary" : "primary"} loading={busy === "setScreenQr"} onClick={() => run("setScreenQr", { enabled: !c.screen_qr })}>
                {c.screen_qr ? "Ascunde codul" : "Afișează codul"}
              </Button>
            </div>
          </Card>
          <Card title={<span className="flex items-center gap-2"><Users className="size-4" /> Jurizare colaborativă</span>}>
            <div className="flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-sm text-slate-300">
                {c.collab_jury
                  ? "Pornită: pe ecranul fiecărui jurat apare butonul „Categoria”, cu notele tuturor juraților din categoria dansului de pe scenă. Jurații își pot corecta singuri notele anterioare până publici dansul sau categoria."
                  : "Oprită: fiecare jurat vede doar nota lui, iar corecturile se fac doar prin „Deblochează pentru corectură” de la Masa tehnică."}
              </p>
              <Button
                variant={c.collab_jury ? "secondary" : "primary"}
                loading={busy === "setCollabJury"}
                onClick={async () =>
                  c.collab_jury
                    ? run("setCollabJury", { enabled: false })
                    : (await confirmDialog("Toți jurații vor vedea notele celorlalți jurați și își vor putea modifica notele anterioare din categorie, până la publicare.", { title: "Pornești jurizarea colaborativă?", confirmLabel: "Pornește" })) && run("setCollabJury", { enabled: true })
                }
              >
                {c.collab_jury ? "Oprește" : "Pornește"}
              </Button>
            </div>
          </Card>
          <Card title={<span className="text-rose-300">Zonă periculoasă</span>} className="border-rose-500/20">
            {c.status === "live" && <div className="mb-3"><Notice kind="warning">Gala este Live, așa că butoanele de ștergere sunt blocate. Ca să le folosești, treci gala pe Ciornă sau Încheiată.</Notice></div>}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={c.status === "live"} loading={busy === "loadSample"} onClick={async () => (await confirmDialog("Criteriile, pragurile, premiile și participanții vor fi înlocuite cu un set demonstrativ (36 participanți).", { title: "Încarci date demo?", confirmLabel: "Încarcă demo" })) && run("loadSample")}>
                <FlaskConical className="size-4" /> Încarcă date demo în această competiție
              </Button>
              <Button variant="danger" disabled={c.status === "live"} loading={busy === "resetScores"} onClick={async () => (await confirmDialog("Toate notele, departajările și alertele se șterg, participanții revin „În așteptare”, iar rezultatele și premiile se depublică. Participanții, jurații și regulile rămân.", { title: "Resetezi notările?", confirmLabel: "Resetează notările", danger: true })) && run("resetScores")}>
                <RotateCcw className="size-4" /> Resetează notările
              </Button>
              <Button variant="danger" disabled={c.status === "live"} onClick={async () => (await confirmDialog("Toți participanții, notele și departajările vor fi șterse. Regulile rămân.", { title: "Golești competiția?", confirmLabel: "Golește", danger: true })) && run("clearData")}>
                <Trash2 className="size-4" /> Golește participanții și notele
              </Button>
              {isSuper && (
                <Button
                  variant="danger"
                  disabled={c.status === "live"}
                  onClick={async () => {
                    if (!(await confirmDialog("Competiția și toate datele ei (participanți, note, jurați, reguli) vor fi șterse definitiv.", { title: "Ștergi competiția?", confirmLabel: "Șterge definitiv", danger: true, typeToConfirm: c.name }))) return;
                    const r = await run("deleteCompetition");
                    if (r) onDeleted();
                  }}
                >
                  <Trash2 className="size-4" /> Șterge competiția
                </Button>
              )}
            </div>
          </Card>
          <RecoveryPanel cid={c.id} onRestored={() => { reload(); onChanged(); }} />
        </div>
      )}
      {tab === "criteria" && <CriteriaEditor key={bundle.criteria.map((x) => x.id).join()} bundle={bundle} run={run} busy={busy} />}
      {tab === "thresholds" && <ThresholdsEditor key={bundle.thresholds.map((x) => x.id).join()} bundle={bundle} run={run} busy={busy} />}
      {tab === "awards" && <AwardsEditor key={bundle.awards.map((x) => x.id).join()} bundle={bundle} run={run} busy={busy} />}
      {tab === "judges" && <SeatsPanel bundle={bundle} run={run} busy={busy} showPins />}
      {tab === "entries" && <EntriesPanel bundle={bundle} run={run} busy={busy} />}
      {tab === "traffic" && <TrafficPanel cid={c.id} />}
    </div>
  );
}

export type { CompetitionBundle };
