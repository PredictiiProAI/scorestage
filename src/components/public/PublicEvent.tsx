"use client";

import { ArrowLeft, Award, BookOpen, Building2, CalendarDays, Download, FileText, MapPin, MonitorPlay, Search, Whistle, Wifi } from "lucide-react";
import { FormatIcon, MedalIcon, TrophyIcon } from "../DanceIcons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { diplomaRank, downloadCertificate, downloadScoresheet } from "@/lib/client/pdf";
import { ENTRY_STATUS_COLOR, ENTRY_STATUS_LABEL, fmtDate, fmtScore, members } from "@/lib/labels";
import { categoryKey, categoryLabel, thresholdTier } from "@/lib/scoring";
import type { Entry } from "@/lib/types";
import { Badge, Button, Card, Input, LiveBadge, Notice, Spinner, Tabs, ThemeToggle, cx } from "../ui";
import { usePublicEvent, type PublicData } from "./usePublicEvent";
import { NameSpotlight } from "../MembersLink";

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
      <header className="relative overflow-hidden border-b border-white/[0.07] px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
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
            <h1 className="text-[26px] font-black leading-tight tracking-tight text-white [text-wrap:balance] sm:text-4xl">{c.name}</h1>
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
          <div key={active.id} className="glass stage-card enter relative overflow-hidden p-4 sm:p-5">
            <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-[var(--accent)] opacity-25 blur-3xl" />
            <div className="relative flex items-center justify-between gap-2">
              <LiveBadge label="Acum pe scenă" />
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-400">{ENTRY_STATUS_LABEL[active.status]}</span>
            </div>
            <div className="relative mt-4 flex items-center gap-3 sm:gap-4">
              <span className="tabular flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--accent),#c026d3)] font-black leading-none text-white shadow-[0_10px_40px_-8px_var(--accent)]"><span className="text-[9px] font-bold uppercase tracking-[0.18em] opacity-80">nr.</span><span className="text-2xl">{active.start_number ?? "—"}</span></span>
              <div className="min-w-0 flex-1">
                <div className="break-words text-[24px] font-black leading-tight tracking-tight text-white sm:text-3xl">{active.entry_name}</div>
                <CategoryChips k={categoryKey(active)} e={active} className="mt-2" />
              </div>
            </div>
            {active.status === "on_floor" && members(active).length > 3 ? (
              <div className="relative mt-4 rounded-2xl bg-white/[0.05] p-3 ring-1 ring-inset ring-white/[0.08]"><NameSpotlight items={members(active)} /></div>
            ) : <div className="relative"><Athletes e={active} /></div>}
            {(active.club_name || active.coach_name) && (
              <div className="relative mt-3 grid gap-1.5 text-[13px]">
                {active.club_name && <div className="flex items-start gap-2"><Building2 className="mt-0.5 size-4 shrink-0 text-slate-500" /><span className="min-w-0 break-words font-medium text-slate-200">{active.club_name}</span></div>}
                {active.coach_name && <div className="flex items-start gap-2"><Whistle className="mt-0.5 size-4 shrink-0 text-slate-500" /><span className="shrink-0 text-slate-500">Antrenor</span><span className="min-w-0 break-words font-medium text-slate-200">{active.coach_name}</span></div>}
              </div>
            )}
          </div>
        )}
        <div className="sticky top-0 z-20 -mx-4 flex flex-col gap-3 border-b border-white/[0.06] bg-[color-mix(in_srgb,var(--background)_82%,transparent)] px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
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
        </div>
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
            <li key={e.id}>
              <EntryCard
                e={e}
                accent={onStage ? "stage" : undefined}
                lead={<span className={cx("tabular flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl font-black leading-none ring-1 ring-inset", onStage ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/40" : "bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent)_30%,transparent),transparent)] text-white ring-white/10")}><span className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-400">nr.</span><span className="text-xl">{e.start_number ?? "—"}</span></span>}
                side={<Badge className={cx("mt-0.5", onStage ? "bg-emerald-500/20 text-emerald-300" : ENTRY_STATUS_COLOR[e.status])}>{onStage ? "Pe scenă" : ENTRY_STATUS_LABEL[e.status]}</Badge>}
                chips
                footer={pub && e.final_score != null ? <span className="tabular ml-auto text-sm font-bold text-white">Notă: {fmtScore(e.final_score, 3)}</span> : null}
              />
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
  const maxTotal = data.criteria.length && data.competition.scoring_formula !== "sum" ? data.criteria.reduce((t, c) => t + Number(c.max_score), 0) : null;
  const shown = useMemo(
    () => cats.map((k) => ({ k, list: data.entries.filter((e) => categoryKey(e) === k && e.computed_place != null && matches(e, q)).sort((a, b) => a.computed_place! - b.computed_place!) })).filter((x) => x.list.length),
    [cats, data.entries, q],
  );
  if (!cats.length) return <Notice kind="info">Rezultatele vor apărea aici după ce masa tehnică publică fiecare categorie.</Notice>;
  if (!shown.length) return <p className="text-sm text-slate-500">Niciun rezultat pentru căutare.</p>;
  return (
    <div className="flex flex-col gap-3">
      {shown.map(({ k, list }) => (
        <section key={k} className="overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.02]">
          <header className="relative flex items-center gap-3 overflow-hidden border-b border-white/[0.07] px-4 py-4">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_140%_at_0%_0%,color-mix(in_srgb,var(--accent)_28%,transparent),transparent_70%)]" />
            <TrophyIcon className="relative size-11" />
            <div className="relative min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Clasament · {list.length} {list.length === 1 ? "participant" : "participanți"}</div>
              <CategoryChips k={k} className="mt-1.5" />
            </div>
          </header>
          <ul className="flex flex-col gap-3 p-3 sm:p-4">
            {list.map((e) => {
              const tier = (thresholds ? rankOf(e)?.tier : e.computed_place) ?? null;
              return (
                <li key={e.id}>
                  <EntryCard
                    e={e}
                    accent={tier === 1 || tier === 2 || tier === 3 ? tier : undefined}
                    lead={tier && tier <= 3 ? <MedalArt tier={tier} /> : <span className="tabular flex size-14 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-lg font-black">{thresholds ? (rankOf(e)?.roman ?? "—") : e.computed_place}</span>}
                    kicker={`Nr. ${e.start_number ?? "—"}`}
                    side={<ScoreBlock score={e.final_score ?? null} max={maxTotal} />}
                    footer={
                      <>
                        {thresholds && e.placement_label ? <PlacePill tier={tier} label={e.placement_label} /> : !thresholds && e.computed_place ? <PlacePill tier={tier} label={`Locul ${e.computed_place}`} /> : <span />}
                        <PdfButtons data={data} e={e} />
                      </>
                    }
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

const TIER_BAR: Record<string, string> = {
  1: "from-[#fde68a] via-amber-400 to-amber-600",
  2: "from-white via-slate-300 to-slate-500",
  3: "from-amber-500 via-amber-700 to-amber-900",
  stage: "from-emerald-300 to-emerald-600",
};
const TIER_CARD: Record<string, string> = {
  1: "border-amber-400/35 bg-[linear-gradient(160deg,rgb(251_191_36/0.12),transparent_55%)] shadow-[0_18px_40px_-24px_rgb(251_191_36/0.6)]",
  2: "border-slate-300/25 bg-[linear-gradient(160deg,rgb(226_232_240/0.08),transparent_55%)]",
  3: "border-amber-700/35 bg-[linear-gradient(160deg,rgb(180_83_9/0.12),transparent_55%)]",
  stage: "border-emerald-400/40 bg-emerald-500/[0.08]",
};

function MedalArt({ tier }: { tier: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/art/medal${tier}.webp`} alt={`Locul ${tier}`} className="size-14 shrink-0 object-contain drop-shadow-[0_6px_14px_rgb(0_0_0/0.35)]" draggable={false} />
  );
}

function ScoreBlock({ score, max }: { score: number | null; max: number | null }) {
  return (
    <div className="shrink-0 text-right leading-none">
      <div className="tabular text-[26px] font-black tracking-tight text-white">{fmtScore(score, 3)}</div>
      {max ? <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">din {fmtScore(max, 0)}</div> : null}
    </div>
  );
}

function PlacePill({ tier, label }: { tier: number | null; label: string }) {
  const cls =
    tier === 1 ? "bg-gradient-to-r from-[#fde68a] to-amber-500 text-black" :
    tier === 2 ? "bg-gradient-to-r from-slate-100 to-slate-400 text-black" :
    tier === 3 ? "bg-gradient-to-r from-amber-600 to-amber-800 text-white" :
    "bg-white/[0.08] text-white";
  return <span className={cx("rounded-full px-3.5 py-1.5 text-[13px] font-black uppercase tracking-wide shadow-sm", cls)}>{label}</span>;
}

function CategoryChips({ k, e, className }: { k: string; e?: Entry; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-center gap-1.5", className)}>
      {categoryLabel(k).split(" · ").map((t, i) => (
        <span key={i} className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset", ["bg-sky-500/10 text-sky-300 ring-sky-400/25", "bg-amber-500/10 text-amber-300 ring-amber-400/25", "bg-fuchsia-500/10 text-fuchsia-300 ring-fuchsia-400/25"][i % 3])}>
          {i === 2 && <FormatIcon format={e?.format ?? t} count={e?.participants.length} className="size-3.5" />}
          {t}
        </span>
      ))}
    </div>
  );
}

function Athletes({ e }: { e: Entry }) {
  const list = members(e);
  if (!list.length) return null;
  const many = list.length > 1;
  return (
    <div className="mt-3 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/[0.06]">
      <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
        <FormatIcon format={e.format} count={e.participants.length} className="size-5" />
        {many ? `Sportivi · ${list.length}` : "Sportiv"}
      </div>
      <ol className={cx("grid gap-x-3 gap-y-1.5", list.length > 3 ? "grid-cols-2" : "grid-cols-1")}>
        {list.map((n, i) => (
          <li key={n + i} className="flex min-w-0 items-baseline gap-1.5">
            {many && <span className="tabular w-4 shrink-0 text-right text-[11px] font-bold text-violet-300">{i + 1}</span>}
            <span className={cx("min-w-0 break-words font-semibold leading-snug text-slate-100", many ? "text-[14px]" : "text-[16px]")}>{n}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function EntryCard({ e, lead, side, kicker, footer, accent, chips }: { e: Entry; lead: React.ReactNode; side?: React.ReactNode; kicker?: string; footer?: React.ReactNode; accent?: number | "stage"; chips?: boolean }) {
  const a = accent === undefined ? undefined : String(accent);
  return (
    <article className={cx("relative overflow-hidden rounded-3xl border p-4", a ? TIER_CARD[a] : "border-white/[0.08] bg-white/[0.03]")}>
      {a && <span className={cx("absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b", TIER_BAR[a])} />}
      <div className="flex items-start gap-3">
        {lead}
        <div className="min-w-0 flex-1">
          {kicker && <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-violet-300">{kicker}</div>}
          <h3 className="break-words text-[19px] font-black leading-tight tracking-tight text-white">{e.entry_name}</h3>
          {chips && <CategoryChips k={categoryKey(e)} e={e} className="mt-2" />}
        </div>
        {side}
      </div>
      <Athletes e={e} />
      {(e.club_name || e.coach_name) && (
        <dl className="mt-3 grid gap-1.5 text-[13px]">
          {e.club_name && <div className="flex items-start gap-2"><Building2 className="mt-0.5 size-4 shrink-0 text-slate-500" /><dt className="sr-only">Club</dt><dd className="min-w-0 break-words font-medium text-slate-300">{e.club_name}</dd></div>}
          {e.coach_name && <div className="flex items-start gap-2"><Whistle className="mt-0.5 size-4 shrink-0 text-slate-500" /><dt className="shrink-0 text-slate-500">Antrenor</dt><dd className="min-w-0 break-words font-medium text-slate-300">{e.coach_name}</dd></div>}
        </dl>
      )}
      {footer && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">{footer}</div>}
    </article>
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
                <li key={id} className="mt-3 first:mt-0">
                  <EntryCard e={e} lead={<MedalArt tier={1} />} kicker={`Nr. ${e.start_number ?? "—"}`} chips footer={<span className="ml-auto"><PdfButtons data={data} e={e} awardName={a.name} /></span>} />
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
