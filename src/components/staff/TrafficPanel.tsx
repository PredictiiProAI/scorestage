"use client";

import { Eye, MonitorPlay, RefreshCw, Smartphone, Star, Users } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { staffApi } from "@/lib/client/api";
import { later } from "@/lib/client/live";
import { Button, Card, LiveDot, Notice, Spinner } from "../ui";

interface Stats {
  live_public: number;
  live_tv: number;
  unique_total: number;
  views_total: number;
  peak: { n: number; at: string } | null;
  last_day: string | null;
  hours: { h: string; n: number }[];
  days: { d: string; n: number; views: number }[];
  devices: Record<string, number>;
  sources: Record<string, number>;
  followers: number;
  stars: number;
  top_clubs: { club: string; n: number }[];
}

const DEVICE: Record<string, string> = { phone: "Telefon", tablet: "Tabletă", desktop: "Calculator", other: "Altele" };
const SOURCE: Record<string, string> = { qr: "Cod QR", direct: "Link direct", social: "Rețele sociale", link: "Alt site" };
const hour = (iso: string) => new Date(iso).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("ro-RO", { day: "numeric", month: "short" });
const fmt = (n: number) => n.toLocaleString("ro-RO");

function Stat({ icon, label, value, hint, live }: { icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode; live?: boolean }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
        {live ? <LiveDot /> : icon}
        {label}
      </div>
      <div className="mt-1 text-3xl font-black tabular-nums text-white">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

function Split({ title, data, labels }: { title: string; data: Record<string, number>; labels: Record<string, string> }) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, [, n]) => s + n, 0) || 1;
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-white">{title}</h3>
      {rows.length === 0 && <p className="text-sm text-slate-400">Încă nu sunt date.</p>}
      <ul className="flex flex-col gap-2">
        {rows.map(([k, n]) => (
          <li key={k}>
            <div className="flex justify-between text-sm"><span className="text-slate-300">{labels[k] ?? k}</span><span className="tabular-nums text-slate-400">{fmt(n)} · {Math.round((n / total) * 100)}%</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><div className="h-full rounded-full bg-[var(--accent,#7c3aed)]" style={{ width: `${(n / total) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TrafficPanel({ cid }: { cid: string }) {
  const [res, setRes] = useState<{ ready: boolean; stats: Stats | null } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setRes(await staffApi<{ ready: boolean; stats: Stats | null }>("traffic", { competitionId: cid }));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [cid]);

  useEffect(() => {
    const cancel = later(load);
    const t = setInterval(() => document.visibilityState === "visible" && load(), 30000);
    return () => { cancel(); clearInterval(t); };
  }, [load]);

  if (!res) return error ? <Notice kind="error">{error}</Notice> : <Spinner />;
  if (!res.ready || !res.stats) {
    return (
      <Card title="Trafic pe pagina publică">
        <Notice kind="warning">Măsurarea traficului nu e activată încă în baza de date. Rulează o singură dată fișierul <b>002_page_visits.sql</b> în Supabase → SQL Editor, apoi revino aici.</Notice>
      </Card>
    );
  }
  const s = res.stats;
  const max = Math.max(1, ...s.hours.map((h) => h.n));
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat live icon={null} label="Acum pe pagină" value={fmt(s.live_public)} hint={s.live_tv ? `+ ${s.live_tv} ${s.live_tv === 1 ? "ecran TV pornit" : "ecrane TV pornite"}` : "spectatori în ultimele 3 minute"} />
        <Stat icon={<Users className="size-3.5" />} label="Vizitatori unici" value={fmt(s.unique_total)} hint="dispozitive diferite, total" />
        <Stat icon={<Eye className="size-3.5" />} label="Deschideri de pagină" value={fmt(s.views_total)} />
        <Stat icon={<MonitorPlay className="size-3.5" />} label="Vârf simultan" value={fmt(s.peak?.n ?? 0)} hint={s.peak ? `la ${hour(s.peak.at)}, ${day(s.peak.at.slice(0, 10))}` : "—"} />
      </div>

      <Card
        title={`Spectatori pe ore${s.last_day ? ` · ${day(s.last_day)}` : ""}`}
        actions={<Button size="sm" variant="secondary" loading={busy} onClick={load}><RefreshCw className="size-4" /> Actualizează</Button>}
      >
        {s.hours.length === 0 ? (
          <p className="text-sm text-slate-400">Încă nu sunt vizite. Datele apar după ce publicul deschide pagina galei.</p>
        ) : (
          <div className="flex h-40 items-end gap-1.5 overflow-x-auto pb-1">
            {s.hours.map((h) => (
              <div key={h.h} className="flex min-w-9 flex-1 flex-col items-center gap-1">
                <span className="text-[11px] tabular-nums text-slate-300">{h.n}</span>
                <div className="w-full rounded-t-md bg-[var(--accent,#7c3aed)]" style={{ height: `${Math.max(4, (h.n / max) * 110)}px` }} />
                <span className="text-[11px] tabular-nums text-slate-500">{hour(h.h).slice(0, 2)}:00</span>
              </div>
            ))}
          </div>
        )}
        {s.days.length > 1 && (
          <p className="mt-3 text-xs text-slate-400">Pe zile: {s.days.map((d) => `${day(d.d)} ${fmt(d.n)} vizitatori`).join(" · ")}</p>
        )}
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <Card title={<span className="inline-flex items-center gap-2"><Smartphone className="size-4" /> Dispozitive și surse</span>}>
          <div className="flex flex-col gap-4">
            <Split title="Dispozitiv" data={s.devices} labels={DEVICE} />
            <Split title="De unde au intrat" data={s.sources} labels={SOURCE} />
          </div>
        </Card>
        <Card title={<span className="inline-flex items-center gap-2"><Star className="size-4" /> Interes</span>} className="md:col-span-2">
          <div className="mb-3 grid grid-cols-2 gap-3">
            <Stat icon={<Users className="size-3.5" />} label="Au urmărit ceva" value={fmt(s.followers)} hint="spectatori cu cel puțin o stea" />
            <Stat icon={<Star className="size-3.5" />} label="Stele date" value={fmt(s.stars)} hint="cluburi și dansuri urmărite" />
          </div>
          <h3 className="mb-2 text-sm font-semibold text-white">Cele mai urmărite cluburi</h3>
          {s.top_clubs.length === 0 ? (
            <p className="text-sm text-slate-400">Nimeni nu a urmărit încă un club.</p>
          ) : (
            <ol className="flex flex-col gap-1.5">
              {s.top_clubs.map((c, i) => (
                <li key={c.club} className="flex items-center gap-3 rounded-xl bg-white/[0.03] px-3 py-2 ring-1 ring-white/[0.06]">
                  <span className="w-5 text-sm font-black text-slate-500">{i + 1}</span>
                  <span className="flex-1 truncate text-sm text-white">{c.club}</span>
                  <span className="text-sm tabular-nums text-amber-300">★ {fmt(c.n)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
      <p className="text-xs text-slate-500">Nu se salvează nume, IP-uri sau alte date personale. Fiecare dispozitiv are doar un cod aleator. Se actualizează singur la 30 de secunde.</p>
    </div>
  );
}
