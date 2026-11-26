"use client";

import { Award, CalendarDays, Download, FileText, MapPin, MonitorPlay, Search, Trophy, Wifi } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { downloadCertificate, downloadScoresheet } from "@/lib/client/pdf";
import { ENTRY_STATUS_COLOR, ENTRY_STATUS_LABEL, fmtDate, fmtScore } from "@/lib/labels";
import { categoryKey, categoryLabel } from "@/lib/scoring";
import type { Entry } from "@/lib/types";
import { Badge, Button, Card, Input, Notice, Spinner, Tabs, cx } from "../ui";
import { usePublicEvent, type PublicData } from "./usePublicEvent";

type Tab = "live" | "results" | "awards";
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function PublicEvent({ slug }: { slug: string }) {
  const { data, error, notFound, connected, visOf } = usePublicEvent(slug);
  const [tab, setTab] = useState<Tab>("live");
  const [q, setQ] = useState("");
  if (!data) {
    return notFound ? (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-lg">{error}</p>
        <Link href="/" className="text-sky-400 hover:underline">Înapoi la ScoreStage</Link>
      </main>
    ) : (
      <Spinner label={error || undefined} />
    );
  }
  const c = data.competition;
  const active = data.entries.find((e) => e.id === c.active_entry_id) ?? null;
  const publishedCats = [...new Set(data.entries.map(categoryKey))].filter((k) => visOf(k) === "published");
  return (
    <div className="flex flex-1 flex-col" style={{ ["--accent" as string]: c.accent_color }}>
      <header className="border-b border-slate-800 bg-[color-mix(in_srgb,var(--accent)_25%,transparent)] px-4 py-4">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          {c.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.logo_url} alt="" className="size-14 rounded-lg bg-white object-contain p-1" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold leading-tight">{c.name}</h1>
            <div className="flex flex-wrap gap-3 text-sm text-slate-300">
              {c.event_date && <span className="flex items-center gap-1"><CalendarDays className="size-4" /> {fmtDate(c.event_date)}</span>}
              {c.location && <span className="flex items-center gap-1"><MapPin className="size-4" /> {c.location}</span>}
              <span className={cx("flex items-center gap-1", connected ? "text-emerald-400" : "text-slate-400")}><Wifi className="size-4" /> {connected ? "Live" : "Actualizare periodică"}</span>
            </div>
          </div>
          <a href={`/e/${c.slug}/screen`} className="hidden sm:block"><Button variant="secondary" size="sm"><MonitorPlay className="size-4" /> Ecran</Button></a>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-3 p-3">
        {c.status === "completed" && <Notice kind="success">Competiția s-a încheiat. Mulțumim tuturor participanților!</Notice>}
        {active && (
          <div className="rounded-xl border-2 border-[var(--accent)] bg-slate-900 p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">Acum pe scenă</div>
            <div className="mt-1 flex items-center gap-3">
              <span className="tabular rounded-lg bg-[var(--accent)] px-3 py-1 text-xl font-black text-white">#{active.start_number ?? "—"}</span>
              <div className="min-w-0">
                <div className="text-lg font-bold">{active.entry_name}</div>
                <div className="text-sm text-slate-400">{[active.club_name, categoryLabel(categoryKey(active))].filter(Boolean).join(" · ")}</div>
              </div>
            </div>
          </div>
        )}
        <div className="relative">
          <Search className="absolute left-3 top-3 size-4 text-slate-500" />
          <Input className="pl-9" placeholder="Caută după nume, club sau număr de start…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "live", label: "Ordine de intrare", icon: <FileText className="size-4" /> },
            { id: "results", label: `Rezultate (${publishedCats.length})`, icon: <Trophy className="size-4" /> },
            { id: "awards", label: `Premii speciale (${data.awards.length})`, icon: <Award className="size-4" /> },
          ]}
        />
        {tab === "live" && <RunOrder data={data} q={q} visOf={visOf} />}
        {tab === "results" && <Results data={data} cats={publishedCats} q={q} />}
        {tab === "awards" && <Awards data={data} />}
      </main>
      <footer className="py-4 text-center text-xs text-slate-600">ScoreStage · rezultate live</footer>
    </div>
  );
}

function matches(e: Entry, q: string) {
  const s = norm(q.trim());
  return !s || norm([e.entry_name, e.club_name, e.participants.join(" "), String(e.start_number ?? "")].join(" ")).includes(s);
}

function RunOrder({ data, q, visOf }: { data: PublicData; q: string; visOf: (k: string) => string }) {
  const [limit, setLimit] = useState(150);
  const list = data.entries.filter((e) => matches(e, q));
  return (
    <Card>
      <ul>
        {list.slice(0, limit).map((e) => {
          const pub = visOf(categoryKey(e)) === "published";
          return (
            <li key={e.id} className={cx("flex items-center gap-3 border-t border-slate-800 py-2 first:border-0", e.id === data.competition.active_entry_id && "bg-emerald-950/40")}>
              <span className="tabular w-12 text-right font-semibold text-slate-400">#{e.start_number ?? "—"}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate">{e.entry_name}</div>
                <div className="truncate text-xs text-slate-500">{[e.club_name, categoryLabel(categoryKey(e))].filter(Boolean).join(" · ")}</div>
              </div>
              {pub && e.final_score != null && <span className="tabular text-sm font-semibold">{fmtScore(e.final_score, 3)}</span>}
              <Badge className={ENTRY_STATUS_COLOR[e.status]}>{ENTRY_STATUS_LABEL[e.status]}</Badge>
            </li>
          );
        })}
      </ul>
      {list.length > limit && <div className="pt-2 text-center"><Button variant="ghost" size="sm" onClick={() => setLimit(limit + 300)}>Arată mai multe ({list.length - limit})</Button></div>}
      {list.length === 0 && <p className="text-sm text-slate-500">Niciun rezultat.</p>}
    </Card>
  );
}

function pdfInput(data: PublicData, e: Entry) {
  return {
    competition: data.competition,
    criteria: data.criteria,
    seats: data.seats,
    entry: e,
    scores: data.scores.filter((s) => s.entry_id === e.id),
    place: e.computed_place ?? null,
    label: e.placement_label ?? null,
  };
}

function PdfButtons({ data, e, awardName }: { data: PublicData; e: Entry; awardName?: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const go = async (k: string, fn: () => Promise<void>) => {
    setBusy(k);
    try { await fn(); } finally { setBusy(null); }
  };
  return (
    <div className="flex gap-1">
      {!awardName && <Button size="sm" variant="ghost" loading={busy === "s"} onClick={() => go("s", () => downloadScoresheet(pdfInput(data, e)))} title="Fișă de notare PDF"><Download className="size-4" /> Fișă</Button>}
      <Button size="sm" variant="ghost" loading={busy === "c"} onClick={() => go("c", () => downloadCertificate({ ...pdfInput(data, e), awardName }))} title="Diplomă PDF"><Award className="size-4" /> Diplomă</Button>
    </div>
  );
}

function Results({ data, cats, q }: { data: PublicData; cats: string[]; q: string }) {
  const thresholds = data.competition.placement_mode === "thresholds";
  const shown = useMemo(
    () => cats.map((k) => ({ k, list: data.entries.filter((e) => categoryKey(e) === k && e.computed_place != null && matches(e, q)).sort((a, b) => a.computed_place! - b.computed_place!) })).filter((x) => x.list.length),
    [cats, data.entries, q],
  );
  if (!cats.length) return <Notice kind="info">Rezultatele vor apărea aici după ce masa tehnică publică fiecare categorie.</Notice>;
  if (!shown.length) return <p className="text-sm text-slate-500">Niciun rezultat pentru căutare.</p>;
  return (
    <div className="flex flex-col gap-3">
      {shown.map(({ k, list }) => (
        <Card key={k} title={categoryLabel(k)}>
          <ul>
            {list.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 border-t border-slate-800 py-2 first:border-0">
                <span className={cx("flex size-9 items-center justify-center rounded-full font-black", e.computed_place === 1 ? "bg-amber-400 text-black" : e.computed_place === 2 ? "bg-slate-300 text-black" : e.computed_place === 3 ? "bg-amber-700 text-white" : "bg-slate-800")}>
                  {e.computed_place}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">#{e.start_number ?? "—"} {e.entry_name}</div>
                  <div className="truncate text-xs text-slate-500">{e.club_name}</div>
                </div>
                {thresholds && e.placement_label && <Badge className="bg-[var(--accent)] text-white">{e.placement_label}</Badge>}
                <span className="tabular w-16 text-right font-semibold">{fmtScore(e.final_score ?? null, 3)}</span>
                <PdfButtons data={data} e={e} />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function Awards({ data }: { data: PublicData }) {
  const byId = new Map(data.entries.map((e) => [e.id, e]));
  if (!data.awards.length) return <Notice kind="info">Premiile speciale vor fi anunțate aici.</Notice>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {data.awards.map((a) => (
        <Card key={a.id} title={<span className="flex items-center gap-2"><Trophy className="size-5 text-amber-400" /> {a.name}</span>}>
          {a.prize_label && <p className="mb-2 text-sm text-slate-400">{a.prize_label}</p>}
          <ol>
            {a.winners.map((id) => {
              const e = byId.get(id);
              return e ? (
                <li key={id} className="flex items-center gap-2 border-t border-slate-800 py-2 first:border-0">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">#{e.start_number ?? "—"} {e.entry_name}</div>
                    <div className="text-xs text-slate-500">{e.club_name}</div>
                  </div>
                  <PdfButtons data={data} e={e} awardName={a.name} />
                </li>
              ) : null;
            })}
          </ol>
        </Card>
      ))}
    </div>
  );
}
