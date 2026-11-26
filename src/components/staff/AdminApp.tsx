"use client";

import { Award, ClipboardList, Cog, FlaskConical, ListOrdered, Plus, Ruler, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { staffApi } from "@/lib/client/api";
import { COMPETITION_STATUS_LABEL, fmtDate } from "@/lib/labels";
import type { CompetitionBundle } from "@/lib/types";
import { LogoutButton, StaffGate, type StaffInfo } from "../StaffGate";
import { Badge, Button, Card, Notice, Spinner, Tabs, cx } from "../ui";
import { CompetitionForm } from "./CompetitionForm";
import { useCompetitionList } from "./CompetitionPicker";
import { EntriesPanel } from "./EntriesPanel";
import { AwardsEditor, CriteriaEditor, ThresholdsEditor } from "./RulesEditors";
import { SeatsPanel } from "./SeatsPanel";
import { useAction, useBundle } from "./useBundle";

type Tab = "settings" | "criteria" | "thresholds" | "awards" | "judges" | "entries";

export function AdminApp() {
  return <StaffGate title="Administrare">{(staff, logout) => <Admin staff={staff} logout={logout} />}</StaffGate>;
}

function Admin({ staff, logout }: { staff: StaffInfo; logout: () => void }) {
  const [reloadKey, setReloadKey] = useState(0);
  const list = useCompetitionList(reloadKey);
  const [cid, setCid] = useState<string | null>(staff.competitionId);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isSuper = staff.role === "super";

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
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-4 py-2">
        <Link href="/" className="font-bold">ScoreStage</Link>
        <span className="text-slate-500">/ Administrare</span>
        <Badge className="ml-2">{isSuper ? "Super admin" : "Organizator"}</Badge>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/desk"><Button size="sm" variant="secondary">Masa tehnică</Button></Link>
          <LogoutButton onClick={logout} />
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-3 p-3 lg:flex-row">
        {isSuper && (
          <aside className="flex w-full flex-col gap-2 lg:w-72">
            <Button onClick={() => { setCreating(true); setCid(null); }}><Plus className="size-4" /> Competiție nouă</Button>
            <Button variant="secondary" loading={busy} onClick={sample} title="Opțional — date demonstrative"><FlaskConical className="size-4" /> Încarcă eveniment demo</Button>
            {error && <Notice kind="error">{error}</Notice>}
            {!list ? <Spinner /> : list.length === 0 ? <p className="text-sm text-slate-500">Nicio competiție încă.</p> : (
              <ul className="flex flex-col gap-1">
                {list.map((c) => (
                  <li key={c.id}>
                    <button
                      onClick={() => { setCid(c.id); setCreating(false); }}
                      className={cx("w-full rounded-lg border px-3 py-2 text-left text-sm", cid === c.id ? "border-[var(--accent)] bg-slate-800" : "border-slate-800 hover:bg-slate-900")}
                    >
                      <div className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ background: c.accent_color }} />
                        <span className="flex-1 truncate font-medium">{c.name}</span>
                      </div>
                      <div className="text-xs text-slate-500">{COMPETITION_STATUS_LABEL[c.status]} · {fmtDate(c.event_date)}</div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}
        <section className="min-w-0 flex-1">
          {creating ? (
            <Card title="Competiție nouă">
              <CompetitionForm
                onSaved={(id) => { setCreating(false); setReloadKey((k) => k + 1); setCid(id); }}
              />
            </Card>
          ) : cid ? (
            <CompetitionAdmin
              key={cid}
              cid={cid}
              isSuper={isSuper}
              onChanged={() => setReloadKey((k) => k + 1)}
              onDeleted={() => { setCid(null); setReloadKey((k) => k + 1); }}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center text-slate-400">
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
  const { run, busy, error: actError } = useAction(cid, reload);
  const [tab, setTab] = useState<Tab>("settings");
  if (!bundle) return error ? <Notice kind="error">{error}</Notice> : <Spinner />;
  const c = bundle.competition;
  return (
    <div className="flex flex-col gap-3" style={{ ["--accent" as string]: c.accent_color }}>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-bold">{c.name}</h1>
        <a href={`/e/${c.slug}`} target="_blank" rel="noreferrer" className="text-sm text-sky-400 hover:underline">/e/{c.slug}</a>
      </div>
      {actError && <Notice kind="error">{actError}</Notice>}
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "settings", label: "Setări", icon: <Cog className="size-4" /> },
          { id: "criteria", label: `Criterii (${bundle.criteria.length})`, icon: <Ruler className="size-4" /> },
          { id: "thresholds", label: "Clasare", icon: <ListOrdered className="size-4" /> },
          { id: "awards", label: `Premii speciale (${bundle.awards.length})`, icon: <Award className="size-4" /> },
          { id: "judges", label: "Juriu", icon: <Users className="size-4" /> },
          { id: "entries", label: `Participanți (${bundle.entries.length})`, icon: <ClipboardList className="size-4" /> },
        ]}
      />
      {tab === "settings" && (
        <>
          <Card title="Setări competiție">
            <CompetitionForm key={c.id + bundle.criteria.length} initial={c} criteria={bundle.criteria} onSaved={() => { reload(); onChanged(); }} />
          </Card>
          <Card title="Zonă periculoasă">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" loading={busy === "loadSample"} onClick={() => confirm("Înlocuiești datele cu un set demonstrativ (criterii, praguri, premii, 36 participanți)?") && run("loadSample")}>
                <FlaskConical className="size-4" /> Încarcă date demo în această competiție
              </Button>
              <Button variant="danger" onClick={() => confirm("Ștergi toți participanții, notele și departajările? Regulile rămân.") && run("clearData")}>
                <Trash2 className="size-4" /> Golește participanții și notele
              </Button>
              {isSuper && (
                <Button
                  variant="danger"
                  onClick={async () => {
                    if (prompt(`Scrie numele competiției pentru a o șterge definitiv:\n${c.name}`) !== c.name) return;
                    const r = await run("deleteCompetition");
                    if (r) onDeleted();
                  }}
                >
                  <Trash2 className="size-4" /> Șterge competiția
                </Button>
              )}
            </div>
          </Card>
        </>
      )}
      {tab === "criteria" && <CriteriaEditor key={bundle.criteria.map((x) => x.id).join()} bundle={bundle} run={run} busy={busy} />}
      {tab === "thresholds" && <ThresholdsEditor key={bundle.thresholds.map((x) => x.id).join()} bundle={bundle} run={run} busy={busy} />}
      {tab === "awards" && <AwardsEditor key={bundle.awards.map((x) => x.id).join()} bundle={bundle} run={run} busy={busy} />}
      {tab === "judges" && <SeatsPanel bundle={bundle} run={run} busy={busy} showPins />}
      {tab === "entries" && <EntriesPanel bundle={bundle} run={run} busy={busy} />}
    </div>
  );
}

export type { CompetitionBundle };
