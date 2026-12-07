"use client";

import { ArchiveRestore, FileArchive, History, RefreshCw, Save } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { staffApi } from "@/lib/client/api";
import { later } from "@/lib/client/live";
import { Button, Card, Notice, Spinner, confirmDialog, toast } from "../ui";

interface SnapshotInfo {
  file: string;
  reason: string;
  created_at: string;
  entries: number;
  scores: number;
  size?: number;
  compressed?: boolean;
}
interface DeletedInfo {
  competitionId: string;
  name: string;
  deleted_at: string;
  file: string;
}

const REASON: Record<string, string> = {
  auto: "Copie automată",
  manual: "Copie manuală",
  resetScores: "Înainte de „Resetează notările”",
  clearData: "Înainte de „Golește participanții”",
  removeJudge: "Înainte de „Șterge juratul”",
  deleteCompetition: "Înainte de ștergerea competiției",
  loadSample: "Înainte de date demo",
  replaceEntries: "Înainte de reimportul participanților",
  deleteEntries: "Înainte de ștergerea unor participanți",
  beforeRestore: "Înainte de o recuperare",
  importScores: "Înainte de importul notelor din Excel",
};

const kb = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toLocaleString("ro-RO", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

const when = (iso: string) =>
  new Date(iso).toLocaleString("ro-RO", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function RecoveryPanel({ cid, onRestored }: { cid: string; onRestored: () => void }) {
  const [list, setList] = useState<SnapshotInfo[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [all, setAll] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await staffApi<{ snapshots: SnapshotInfo[] }>("listSnapshots", { competitionId: cid });
      setList(r.snapshots);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [cid]);

  useEffect(() => later(load), [load]);

  const save = async () => {
    setBusy("save");
    try {
      await staffApi("takeSnapshot", { competitionId: cid });
      toast.success("Copie salvată");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const compact = async () => {
    setBusy("compact");
    try {
      let done = { compressed: 0, removed: 0 };
      for (let i = 0; i < 10; i++) {
        const r = await staffApi<{ compressed: number; removed: number; left: number }>("compactSnapshots", { competitionId: cid });
        done = { compressed: done.compressed + r.compressed, removed: done.removed + r.removed };
        if (!r.left) break;
      }
      toast.success(`Gata: ${done.compressed} copii comprimate, ${done.removed} copii identice eliminate`);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const restore = async (s: SnapshotInfo) => {
    const ok = await confirmDialog(
      `Gala revine exact cum era la ${when(s.created_at)} (${s.entries} dansuri, ${s.scores} note). Starea de acum se salvează înainte, ca să poți reveni dacă e nevoie.`,
      { title: "Recuperezi această copie?", confirmLabel: "Recuperează" },
    );
    if (!ok) return;
    setBusy(s.file);
    try {
      await staffApi("restoreSnapshot", { competitionId: cid, file: s.file });
      toast.success("Gala a fost recuperată");
      await load();
      onRestored();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const shown = list ? (all ? list : list.slice(0, 8)) : [];
  const total = list?.reduce((n, s) => n + (s.size ?? 0), 0) ?? 0;
  const loose = list?.filter((s) => !s.compressed).length ?? 0;
  return (
    <Card
      title={<span className="flex items-center gap-2"><History className="size-4" /> Recuperare</span>}
      actions={
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={load} aria-label="Reîncarcă"><RefreshCw className="size-4" /></Button>
          <Button size="sm" variant="secondary" loading={busy === "save"} onClick={save}><Save className="size-4" /> Salvează o copie acum</Button>
        </div>
      }
    >
      <p className="mb-3 text-sm text-slate-400">
        Înainte de orice ștergere se salvează automat o copie a galei. Cât gala e Live, se salvează o copie la 15 minute, doar dacă s-a schimbat ceva. După ce gala e Încheiată nu se mai salvează automat nimic. Copiile se salvează comprimate și se păstrează 30 de zile.
      </p>
      {list && list.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-slate-400">
          <span>{list.length} copii · {kb(total)} în total</span>
          {loose > 0 && (
            <Button size="sm" variant="secondary" loading={busy === "compact"} disabled={!!busy} onClick={compact}>
              <FileArchive className="size-4" /> Comprimă copiile vechi ({loose})
            </Button>
          )}
        </div>
      )}
      {error && <Notice kind="error">{error}</Notice>}
      {!list && !error ? (
        <Spinner />
      ) : list && list.length === 0 ? (
        <p className="text-sm text-slate-500">Nicio copie încă.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-white/[0.07]">
          {shown.map((s) => (
            <li key={s.file} className="flex flex-wrap items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{REASON[s.reason] ?? s.reason}</div>
                <div className="text-xs text-slate-500">{when(s.created_at)} · {s.entries} dansuri · {s.scores} note{s.size ? ` · ${kb(s.size)}` : ""}</div>
              </div>
              <Button size="sm" variant="secondary" loading={busy === s.file} disabled={!!busy} onClick={() => restore(s)}>
                <ArchiveRestore className="size-4" /> Recuperează
              </Button>
            </li>
          ))}
        </ul>
      )}
      {list && list.length > 8 && (
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAll((v) => !v)}>
          {all ? "Arată mai puține" : `Arată toate (${list.length})`}
        </Button>
      )}
    </Card>
  );
}

export function DeletedCompetitions({ onRestored }: { onRestored: (id: string) => void }) {
  const [list, setList] = useState<DeletedInfo[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setList((await staffApi<{ deleted: DeletedInfo[] }>("listDeleted")).deleted);
    } catch {
      setList([]);
    }
  }, []);
  useEffect(() => later(load), [load]);

  if (!list.length) return null;
  const restore = async (d: DeletedInfo) => {
    if (!(await confirmDialog(`„${d.name}” revine cu toți participanții, notele și jurații, exact cum era înainte de ștergere.`, { title: "Recuperezi competiția?", confirmLabel: "Recuperează" }))) return;
    setBusy(d.competitionId);
    try {
      await staffApi("restoreSnapshot", { competitionId: d.competitionId, file: d.file });
      toast.success("Competiția a fost recuperată");
      await load();
      onRestored(d.competitionId);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="mt-2 flex flex-col gap-1 border-t border-white/[0.07] pt-3">
      <div className="px-1 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Competiții șterse</div>
      {list.map((d) => (
        <div key={d.competitionId} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm">
          <div className="min-w-0 flex-1">
            <div className="truncate">{d.name}</div>
            <div className="text-xs text-slate-500">ștearsă {when(d.deleted_at)}</div>
          </div>
          <Button size="sm" variant="secondary" loading={busy === d.competitionId} onClick={() => restore(d)} aria-label="Recuperează">
            <ArchiveRestore className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
