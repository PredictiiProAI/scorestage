"use client";

import { ArrowLeft, Award, BookOpen, Building2, CalendarDays, Download, FileText, MapPin, MonitorPlay, Search, Whistle, Wifi } from "lucide-react";
import { FormatIcon, MedalIcon, TrophyIcon } from "../DanceIcons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { diplomaRank, downloadCertificate, downloadScoresheet } from "@/lib/client/pdf";
import { ENTRY_STATUS_COLOR, ENTRY_STATUS_LABEL, clubCoach, fmtDate, fmtScore, members } from "@/lib/labels";
import { categoryKey, categoryLabel, thresholdTier } from "@/lib/scoring";
import type { Entry } from "@/lib/types";
import { Badge, Button, Card, Input, LiveBadge, Notice, Spinner, Tabs, ThemeToggle, cx } from "../ui";
import { usePublicEvent, type PublicData } from "./usePublicEvent";
import { MembersLink, NameSpotlight } from "../MembersLink";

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
      <header className="relative overflow-hidden border-b border-white/[0.07] px-4 py-8 sm:px-6 lg:px-8">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(70%_120%_at_20%_0%,color-mix(in_srgb,var(--accent)_40%,transparent),transparent_70%)]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,var(--accent),transparent)]" />
        <div className="enter mx-auto flex max-w-5xl items-center gap-4">
          <BackButton />
          {c.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.logo_url} alt="" className="size-16 rounded-2xl bg-white/90 object-contain p-1 shadow-[0_0_30px_-6px_var(--accent)]" />
          )}
          <div className="min-w-0 flex-1">
            <div className="mb-1">{c.status === "live" ? <LiveBadge /> : null}</div>
            <h1 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl">{c.name}</h1>
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-300 [&>span]:rounded-full [&>span]:bg-white/[0.06] [&>span]:px-2.5 [&>span]:py-1 [&>span]:ring-1 [&>span]:ring-white/10">
              {c.event_date && <span className="flex items-center gap-1"><CalendarDays className="size-4" /> {fmtDate(c.event_date)}</span>}
              {c.location && <span className="flex items-center gap-1"><MapPin className="size-4" /> {c.location}</span>}
              <span className={cx("flex items-center gap-1", connected ? "text-emerald-400" : "text-slate-400")}><Wifi className="size-4" /> {connected ? "Live" : "Actualizare periodică"}</span>
            </div>
          </div>
          <Link href="/ghid" className="self-start sm:self-center"><Button variant="ghost" size="sm" title="Ghid pentru public"><BookOpen className="size-4" /> <span className="hidden sm:inline">Ghid</span></Button></Link>
          <a href={`/e/${c.slug}/screen`} className="hidden sm:block"><Button variant="secondary" size="sm"><MonitorPlay className="size-4" /> Ecran</Button></a>
          <ThemeToggle className="self-start sm:self-center" />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
        {c.status === "completed" && <Notice kind="success">Competiția s-a încheiat. Mulțumim tuturor participanților!</Notice>}
        {active && (
          <div key={active.id} className="glass stage-card enter p-5">
            <LiveBadge label="Acum pe scenă" />
            <div className="mt-3 flex items-center gap-4">
              <span className="tabular rounded-2xl bg-[var(--accent)] px-4 py-2 text-3xl font-black text-white shadow-[0_10px_40px_-8px_var(--accent)]">#{active.start_number ?? "—"}</span>
              <div className="min-w-0 flex-1">
                <div className="text-2xl font-bold tracking-tight text-white">{active.entry_name}</div>
                {active.status === "on_floor" && members(active).length > 3 ? (
                  <NameSpotlight items={members(active)} className="my-2" />
                ) : members(active).length > 0 && <div className="mt-1 text-[15px] font-semibold text-slate-100">{members(active).join(", ")}</div>}
                {clubCoach(active) && <div className="text-sm text-slate-400">{clubCoach(active)}</div>}
                <div className="text-sm font-medium text-slate-300">{categoryLabel(categoryKey(active))}</div>
              </div>
            </div>
          </div>
        )}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <Input className="h-12 pl-11" placeholder="Caută nume, club sau nr.…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "live", label: "Ordine de intrare", icon: <FileText className="size-4" /> },
            { id: "results", label: `Rezultate (${publishedCats.length})`, icon: <TrophyIcon className="size-5" /> },
            { id: "awards", label: `Premii speciale (${data.awards.length})`, icon: <MedalIcon className="size-5" /> },
          ]}
        />
        <div key={tab} className="contents">
        {tab === "live" && <RunOrder data={data} q={q} visOf={visOf} />}
        {tab === "results" && <Results data={data} cats={publishedCats} q={q} />}
        {tab === "awards" && <Awards data={data} />}
        </div>
      </main>
      <footer className="border-t border-white/[0.06] py-6 text-center text-xs text-slate-600">ScoreStage · rezultate live</footer>
    </div>
  );
}

function matches(e: Entry, q: string) {
  const s = norm(q.trim());
  return !s || norm([e.entry_name, e.club_name, e.coach_name ?? "", e.participants.join(" "), String(e.start_number ?? "")].join(" ")).includes(s);
}

function RunOrder({ data, q, visOf }: { data: PublicData; q: string; visOf: (k: string) => string }) {
  const [limit, setLimit] = useState(150);
  const list = data.entries.filter((e) => matches(e, q));
  return (
    <div>
      <ul className="flex flex-col gap-2.5">
        {list.slice(0, limit).map((e) => {
          const pub = visOf(categoryKey(e)) === "published";
          const onStage = e.id === data.competition.active_entry_id;
          return (
            <li key={e.id} className={cx("flex items-start gap-3 rounded-2xl border p-3 sm:gap-4 sm:p-4", onStage ? "border-emerald-400/40 bg-emerald-500/10" : "border-white/[0.08] bg-white/[0.03]")}>
              <span className={cx("tabular flex h-12 min-w-12 shrink-0 items-center justify-center rounded-xl px-1.5 text-lg font-black ring-1 ring-inset", onStage ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/40" : "bg-violet-500/10 text-violet-300 ring-violet-400/25")}>#{e.start_number ?? "—"}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 break-words text-[17px] font-bold leading-snug tracking-tight text-white">{e.entry_name}</div>
                  <Badge className={cx("mt-0.5", ENTRY_STATUS_COLOR[e.status])}>{onStage ? "Pe scenă" : ENTRY_STATUS_LABEL[e.status]}</Badge>
                </div>
                <MembersLink entry={e} prominent />
                {e.club_name && <div className="mt-1.5 flex items-start gap-2 text-[13px] text-slate-400"><Building2 className="mt-0.5 size-3.5 shrink-0" />{e.club_name}</div>}
                {e.coach_name && <div className="mt-0.5 flex items-start gap-2 text-[13px] text-slate-400"><Whistle className="mt-0.5 size-3.5 shrink-0" />Antrenor: {e.coach_name}</div>}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {categoryLabel(categoryKey(e)).split(" · ").map((t, i) => (
                    <span key={i} className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", ["bg-sky-500/10 text-sky-300 ring-sky-400/25", "bg-amber-500/10 text-amber-300 ring-amber-400/25", "bg-fuchsia-500/10 text-fuchsia-300 ring-fuchsia-400/25"][i % 3], i === 2 && "inline-flex items-center gap-1")}>{i === 2 && <FormatIcon format={e.format} count={e.participants.length} className="size-3.5" />}{t}</span>
                  ))}
                  {pub && e.final_score != null && <span className="tabular ml-auto rounded-full bg-white/[0.07] px-2.5 py-0.5 text-sm font-bold text-white">{fmtScore(e.final_score, 3)}</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {list.length > limit && <div className="pt-2 text-center"><Button variant="ghost" size="sm" onClick={() => setLimit(limit + 300)}>Arată mai multe ({list.length - limit})</Button></div>}
      {list.length === 0 && <p className="text-sm text-slate-500">Niciun rezultat.</p>}
    </div>
  );
}

function pdfInput(data: PublicData, e: Entry) {
  return {
    competition: data.competition,
    criteria: data.criteria,
    seats: data.seats,
    entry: e,
    scores: data.scores.filter((s) => s.entry_id === e.id),
    ...diplomaRank(data.competition, e),
  };
}

function PdfButtons({ data, e, awardName }: { data: PublicData; e: Entry; awardName?: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const go = async (k: string, fn: () => Promise<void>) => {
    setBusy(k);
    try { await fn(); } finally { setBusy(null); }
  };
  return (
    <div className="flex gap-2">
      {!awardName && <Button size="sm" variant="secondary" loading={busy === "s"} onClick={() => go("s", () => downloadScoresheet(pdfInput(data, e)))} title="Fișă de notare PDF"><Download className="size-4" /> Fișă</Button>}
      <Button size="sm" variant="secondary" loading={busy === "c"} onClick={() => go("c", () => downloadCertificate({ ...pdfInput(data, e), awardName }))} title="Diplomă PDF"><Award className="size-4" /> Diplomă</Button>
    </div>
  );
}

function Results({ data, cats, q }: { data: PublicData; cats: string[]; q: string }) {
  const thresholds = data.competition.placement_mode === "thresholds";
  const rankOf = (e: PublicData["entries"][number]) => (thresholds ? thresholdTier(e.placement_label, data.thresholds) : null);
  const shown = useMemo(
    () => cats.map((k) => ({ k, list: data.entries.filter((e) => categoryKey(e) === k && e.computed_place != null && matches(e, q)).sort((a, b) => a.computed_place! - b.computed_place!) })).filter((x) => x.list.length),
    [cats, data.entries, q],
  );
  if (!cats.length) return <Notice kind="info">Rezultatele vor apărea aici după ce masa tehnică publică fiecare categorie.</Notice>;
  if (!shown.length) return <p className="text-sm text-slate-500">Niciun rezultat pentru căutare.</p>;
  return (
    <div className="flex flex-col gap-3">
      {shown.map(({ k, list }) => (
        <Card key={k} title={<span className="flex items-center gap-2"><TrophyIcon className="size-6" /> {categoryLabel(k)}</span>}>
          <ul className="flex flex-col gap-2.5">
            {list.map((e) => {
              const tier = thresholds ? rankOf(e)?.tier : e.computed_place;
              return (
                <li key={e.id} className={cx("rounded-2xl border p-3 sm:p-4", tier === 1 ? "border-amber-400/30 bg-amber-500/[0.07]" : "border-white/[0.08] bg-white/[0.03]")}>
                  <div className="flex items-start gap-3">
                    <span className={cx("tabular flex size-12 shrink-0 items-center justify-center rounded-full text-lg font-black ring-1 ring-white/15", tier === 1 ? "bg-gradient-to-br from-[#fde68a] to-amber-500 text-black shadow-[0_0_20px_-4px_rgb(251_191_36)]" : tier === 2 ? "bg-gradient-to-br from-slate-100 to-slate-400 text-black shadow-[0_0_16px_-6px_rgb(226_232_240)]" : tier === 3 ? "bg-gradient-to-br from-amber-600 to-amber-900 text-white shadow-[0_0_16px_-6px_rgb(180_83_9)]" : "bg-white/[0.06]")}>
                      {thresholds ? (rankOf(e)?.roman ?? "—") : e.computed_place}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 break-words text-[17px] font-bold leading-snug tracking-tight text-white"><span className="text-violet-300">#{e.start_number ?? "—"}</span> {e.entry_name}</div>
                        <span className="tabular shrink-0 rounded-xl bg-white/[0.08] px-2.5 py-1 text-lg font-black leading-none text-white">{fmtScore(e.final_score ?? null, 3)}</span>
                      </div>
                      <MembersLink entry={e} prominent />
                      {e.club_name && <div className="mt-1.5 flex items-start gap-2 text-[13px] text-slate-400"><Building2 className="mt-0.5 size-3.5 shrink-0" />{e.club_name}</div>}
                      {e.coach_name && <div className="mt-0.5 flex items-start gap-2 text-[13px] text-slate-400"><Whistle className="mt-0.5 size-3.5 shrink-0" />Antrenor: {e.coach_name}</div>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                    {thresholds && e.placement_label ? <Badge className="bg-[var(--accent)] px-3 py-1 text-sm text-white">{e.placement_label}</Badge> : <span />}
                    <PdfButtons data={data} e={e} />
                  </div>
                </li>
              );
            })}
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
        <Card key={a.id} title={<span className="flex items-center gap-2"><TrophyIcon className="size-7" /> {a.name}</span>}>
          {a.prize_label && <p className="mb-2 text-sm text-slate-400">{a.prize_label}</p>}
          <ol>
            {a.winners.map((id) => {
              const e = byId.get(id);
              return e ? (
                <li key={id} className="border-t border-white/[0.07] py-3 first:border-0 first:pt-0">
                  <div className="break-words text-[17px] font-bold leading-snug text-white"><span className="text-violet-300">#{e.start_number ?? "—"}</span> {e.entry_name}</div>
                  <MembersLink entry={e} prominent />
                  {e.club_name && <div className="mt-1.5 flex items-start gap-2 text-[13px] text-slate-400"><Building2 className="mt-0.5 size-3.5 shrink-0" />{e.club_name}</div>}
                  {e.coach_name && <div className="mt-0.5 flex items-start gap-2 text-[13px] text-slate-400"><Whistle className="mt-0.5 size-3.5 shrink-0" />Antrenor: {e.coach_name}</div>}
                  <div className="mt-2 flex justify-end"><PdfButtons data={data} e={e} awardName={a.name} /></div>
                </li>
              ) : null;
            })}
          </ol>
        </Card>
      ))}
    </div>
  );
}

function BackButton() {
  const router = useRouter();
  const goBack = () => {
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else router.push("/");
  };
  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Înapoi"
      title="Înapoi"
      className="flex shrink-0 items-center gap-2 self-start rounded-xl border border-white/10 bg-white/[0.05] p-2 text-sm text-slate-300 transition hover:border-white/20 hover:bg-white/[0.1] hover:text-white active:scale-95 sm:self-center sm:px-3"
    >
      <ArrowLeft className="size-5" /> <span className="hidden sm:inline">Înapoi</span>
    </button>
  );
}
