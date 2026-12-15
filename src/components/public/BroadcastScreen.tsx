"use client";

import { ArrowLeft, Check, Maximize } from "lucide-react";
import { StageIllustration, TrophyIcon } from "../DanceIcons";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ENTRY_STATUS_LABEL, clubCoach, fmtDate, fmtScore, members, membersShort } from "@/lib/labels";
import { categoryKey, categoryLabel, thresholdTier } from "@/lib/scoring";
import { Spinner, cx } from "../ui";
import { later } from "@/lib/client/live";
import { useTrack } from "@/lib/client/track";
import { usePublicEvent } from "./usePublicEvent";
import { ScreenQr } from "../PublicQr";
import { NameSpotlight, NamesGrid } from "../MembersLink";
import { TvShowcase } from "./TvShowcase";
import { TvAnnouncement } from "./Announcements";

export function BroadcastScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const { data, error, isPub } = usePublicEvent(slug, 10000);
  useTrack(data?.competition.id, "tv");
  const [slide, setSlide] = useState(0);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const cancel = later(() => setNow(new Date()));
    const t = setInterval(() => { setSlide((s) => s + 1); setNow(new Date()); }, 12000);
    return () => { cancel(); clearInterval(t); };
  }, []);

  const panels = useMemo(() => {
    if (!data) return [];
    const cats = [...new Set(data.entries.filter(isPub).map(categoryKey))];
    const thresholds = data.competition.placement_mode === "thresholds";
    const out: { title: string; rows: { place: string; rank: string; name: string; who: string; sub: string; label: string | null; score: string }[] }[] = [];
    for (const k of cats) {
      const list = data.entries.filter((e) => categoryKey(e) === k && e.computed_place != null).sort((a, b) => a.computed_place! - b.computed_place!).slice(0, 6);
      if (list.length) out.push({ title: categoryLabel(k), rows: list.map((e) => { const t = thresholds ? thresholdTier(e.placement_label, data.thresholds) : null; return { place: thresholds ? (t?.roman ?? "—") : String(e.computed_place), rank: String(thresholds ? (t?.tier ?? "") : e.computed_place), name: e.entry_name, who: membersShort(e), sub: clubCoach(e), label: thresholds ? (e.placement_label ?? null) : null, score: e.final_score != null ? fmtScore(e.final_score, 3) : "" }; }) });
    }
    const byId = new Map(data.entries.map((e) => [e.id, e]));
    for (const a of data.awards) {
      out.push({ title: a.name, rows: a.winners.map((id, i) => ({ place: String(i + 1), rank: String(i + 1), name: byId.get(id)?.entry_name ?? "", who: byId.get(id) ? membersShort(byId.get(id)!) : "", sub: clubCoach(byId.get(id) ?? {}), label: null, score: byId.get(id)?.final_score != null ? fmtScore(byId.get(id)!.final_score, 3) : "" })) });
    }
    return out;
  }, [data, isPub]);

  if (!data) return <Spinner label={error || undefined} />;
  const c = data.competition;
  const idx = data.entries.findIndex((e) => e.id === c.active_entry_id);
  const active = idx >= 0 ? data.entries[idx] : null;
  const ended = c.status === "completed";
  const clubCount = new Set(data.entries.map((e) => e.club_name).filter(Boolean)).size;
  const athleteCount = new Set(data.entries.flatMap((e) => e.participants.map((p) => `${e.club_name ?? ""}|${p.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()}`))).size;
  const upcoming = ended ? [] : data.entries.slice(idx + 1).filter((e) => e.status === "pending" || e.status === "reperform").slice(0, active ? (members(active).length > 3 ? 1 : 2) : 4);
  const panel = panels.length ? panels[slide % panels.length] : null;

  const goBack = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    if (window.history.length > 1 && document.referrer.startsWith(window.location.origin)) router.back();
    else router.push(`/e/${slug}`);
  };

  const medal = (p: string) =>
    p === "1"
      ? "bg-gradient-to-br from-amber-200 to-amber-500 text-black shadow-[0_0_40px_-6px_rgb(251_191_36)]"
      : p === "2"
        ? "bg-gradient-to-br from-[#f1f5f9] to-[#94a3b8] text-black shadow-[0_0_30px_-8px_rgb(226_232_240)]"
        : p === "3"
          ? "bg-gradient-to-br from-amber-600 to-amber-900 text-white shadow-[0_0_30px_-8px_rgb(180_83_9)]"
          : "bg-white/[0.08] text-white";

  return (
    <div className="theme-dark relative flex min-h-dvh flex-col overflow-hidden bg-[#03040a] p-3 text-white sm:p-6 xl:p-10" style={{ ["--accent" as string]: c.accent_color }}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_15%_0%,color-mix(in_srgb,var(--accent)_35%,transparent),transparent_70%),radial-gradient(50%_40%_at_100%_100%,rgb(34_211_238/0.12),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,transparent,var(--accent),#22d3ee,var(--accent),transparent)] shadow-[0_0_30px_var(--accent)]" />
      <header className="relative flex flex-wrap items-center gap-3 sm:gap-5 lg:flex-nowrap">
        <button onClick={goBack} className="flex shrink-0 items-center gap-2 rounded-xl p-2 text-lg text-slate-400 sm:px-3 sm:py-3 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white" aria-label="Înapoi">
          <ArrowLeft className="size-5 sm:size-7" /> <span className="hidden xl:inline">Înapoi</span>
        </button>
        {c.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.logo_url} alt="" className="size-12 shrink-0 rounded-2xl bg-white object-contain p-1.5 sm:size-20 shadow-[0_0_40px_-8px_var(--accent)]" />
        )}
        <div className="order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">
          <h1 className="led line-clamp-2 text-2xl font-black leading-tight tracking-tight [text-wrap:balance] sm:text-4xl lg:text-4xl xl:text-5xl">{c.name}</h1>
          <div className="mt-1 truncate text-xs font-medium uppercase tracking-[0.2em] text-slate-400 sm:text-base lg:text-xl">{[fmtDate(c.event_date), c.location].filter(Boolean).join(" · ")}</div>
        </div>
        {c.status === "live" && (
          <span className="ml-auto flex shrink-0 items-center gap-2 rounded-full bg-rose-600 px-3 py-1 text-base font-black sm:ml-0 sm:gap-3 sm:px-5 sm:py-2 sm:text-2xl uppercase tracking-widest shadow-[0_0_40px_-4px_rgb(225_29_72)]">
            <span className="live-dot size-3 text-white" /> Live
          </span>
        )}
        {ended && (
          <span className="ml-auto flex shrink-0 items-center gap-2 rounded-full bg-sky-500/15 px-3 py-1 text-base font-black uppercase tracking-widest text-sky-200 ring-1 ring-sky-400/40 sm:ml-0 sm:px-4 sm:py-2 sm:text-lg xl:text-2xl">
            <Check className="size-5 xl:size-7" /> Încheiată
          </span>
        )}
        {c.screen_qr && <ScreenQr slug={slug} />}
        <div className="tabular shrink-0 rounded-2xl bg-white/[0.05] px-3 py-1 text-2xl font-bold sm:px-5 sm:py-2 sm:text-4xl lg:text-5xl text-slate-100 ring-1 ring-white/10">{now?.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" })}</div>
        <button onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})} className="shrink-0 rounded-xl p-2 text-slate-500 transition sm:p-3 hover:bg-white/10 hover:text-white" aria-label="Ecran complet">
          <Maximize className="size-5 sm:size-7" />
        </button>
      </header>
      <div className="relative mt-4 grid flex-1 gap-4 sm:mt-8 sm:gap-8 lg:grid-cols-[1.35fr_1fr]">
        <section className="flex flex-col gap-4 sm:gap-8">
          <div className="scanlines stage-card relative flex flex-1 flex-col justify-center overflow-hidden rounded-[2rem] border-2 p-5 sm:p-8 lg:p-10">
            <div className="flex items-center gap-3 text-base font-black uppercase tracking-[0.3em] text-white/90 sm:gap-4 sm:text-2xl lg:text-3xl">
              <span className="h-6 w-1.5 rounded-full sm:h-10 sm:w-2 bg-[var(--accent)] shadow-[0_0_24px_var(--accent)]" /> {ended ? "Final de gală" : "Acum pe scenă"}
            </div>
            {ended ? (
              <div className="reveal mt-5 flex items-center gap-5 sm:mt-8 sm:gap-8">
                <TrophyIcon className="size-20 shrink-0 drop-shadow-[0_0_40px_rgb(251_191_36/0.55)] sm:size-32 2xl:size-44" />
                <div className="min-w-0">
                  <div className="led text-3xl font-black leading-[1.05] tracking-tight [text-wrap:balance] sm:text-5xl 2xl:text-7xl">Competiția s-a încheiat</div>
                  <div className="mt-3 text-lg text-slate-300 sm:text-2xl xl:text-3xl">Mulțumim tuturor participanților!</div>
                  {data.entries.length > 0 && (
                    <div className="tabular mt-5 flex flex-wrap gap-x-6 gap-y-2 text-base font-bold uppercase tracking-[0.15em] text-slate-400 sm:mt-8 sm:text-xl xl:text-2xl">
                      <span><b className="text-white">{data.entries.length}</b> dansuri</span>
                      {clubCount > 0 && <span><b className="text-white">{clubCount}</b> {clubCount === 1 ? "club" : "cluburi"}</span>}
                      {athleteCount > 0 && <span><b className="text-white">{athleteCount}</b> sportivi</span>}
                    </div>
                  )}
                </div>
              </div>
            ) : active ? (
              <div key={active.id} className="reveal">
                <div className="mt-5 flex flex-wrap items-center gap-4 sm:mt-8 sm:flex-nowrap sm:gap-8">
                  <span className="tabular shrink-0 rounded-3xl bg-[var(--accent)] px-5 py-2 text-5xl font-black sm:px-8 sm:py-4 sm:text-7xl lg:text-8xl shadow-[inset_0_2px_0_rgb(255_255_255/0.3),0_0_80px_-10px_var(--accent)]">#{active.start_number ?? "—"}</span>
                  <div className="min-w-0 flex-1">
                    <div className="led break-words text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl">{active.entry_name}</div>
                    {members(active).length > 3 ? (
                      active.status === "on_floor" ? (
                        <NameSpotlight big items={members(active)} className="mt-4" />
                      ) : (
                        <NamesGrid items={members(active)} per={9} running={false} className="mt-3 text-lg text-slate-200 sm:text-xl" />
                      )
                    ) : members(active).length > 0 && <div className="mt-3 text-xl text-slate-300 sm:text-3xl">{members(active).join(", ")}</div>}
                  </div>
                </div>
                {clubCoach(active) && <div className="mt-5 text-xl font-semibold text-slate-200 sm:mt-8 sm:text-3xl lg:text-4xl">{clubCoach(active)}</div>}
                <div className={cx("whitespace-nowrap text-lg font-medium text-slate-400 sm:text-2xl lg:text-3xl", clubCoach(active) ? "mt-2" : "mt-5 sm:mt-8")}>{categoryLabel(categoryKey(active))}</div>
                <div className="mt-3 text-base font-medium uppercase tracking-widest sm:text-2xl text-[var(--accent)] [filter:brightness(1.5)]">{ENTRY_STATUS_LABEL[active.status]}</div>
              </div>
            ) : (
              <div className="mt-5 flex items-center gap-5 sm:mt-8 sm:gap-8"><StageIllustration className="w-28 shrink-0 sm:w-56" /><div className="text-3xl font-bold text-slate-500 sm:text-5xl">Pauză — revenim în curând</div></div>
            )}
          </div>
          {upcoming.length > 0 && (
            <div className="glass rounded-[2rem] p-5 sm:p-7">
              <div className="mb-4 text-base sm:text-2xl font-black uppercase tracking-[0.3em] text-slate-400">Urmează</div>
              <ul className="flex flex-col gap-3">
                {upcoming.map((e, i) => (
                  <li key={e.id} className={cx("reveal flex items-center gap-3 text-lg sm:gap-5 sm:text-3xl", i === 0 ? "font-bold text-white" : "text-slate-400")} style={{ ["--d" as string]: `${i * 90}ms` }}>
                    <span className={cx("tabular w-14 shrink-0 rounded-xl py-1 text-center sm:w-28", i === 0 ? "bg-white/10 ring-1 ring-[var(--accent)]" : "")}>#{e.start_number ?? "—"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-nowrap">
                        <span className="line-clamp-2 min-w-0 sm:truncate">{e.entry_name}</span>
                        <TvChips k={categoryKey(e)} />
                      </span>
                      {members(e).length > 3 ? (
                        <span className="block truncate text-sm font-normal text-slate-300 sm:text-xl">{membersShort(e)} sportivi</span>
                      ) : members(e).length > 0 && <span className="block line-clamp-2 text-sm font-normal text-slate-300 sm:truncate sm:text-xl">{membersShort(e)}</span>}
                      {clubCoach(e) && <span className="block line-clamp-2 text-sm font-normal text-slate-500 sm:truncate sm:text-lg">{clubCoach(e)}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <section className="glass flex flex-col rounded-[2rem] p-5 sm:p-7">
          {panel ? (
            <div key={slide} className="flex flex-1 flex-col">
              <div className="reveal mb-6 flex items-center gap-3 text-2xl font-black sm:gap-4 sm:text-4xl tracking-tight">
                <TrophyIcon className="size-9 sm:size-12 drop-shadow-[0_0_16px_rgb(251_191_36/0.6)]" /> <span className="led truncate">{panel.title}</span>
              </div>
              <ul className="flex flex-col gap-2.5 sm:gap-3">
                {panel.rows.map((r, i) => (
                  <li key={i} className={cx("reveal flex items-center gap-3 rounded-2xl p-2.5 ring-1 sm:gap-4 sm:px-4 sm:py-2.5", r.rank === "1" ? "bg-amber-400/10 ring-amber-300/40" : "bg-white/[0.04] ring-white/10")} style={{ ["--d" as string]: `${200 + i * 140}ms` }}>
                    {["1", "2", "3"].includes(r.rank) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={`/art/medal${r.rank}.webp`} alt={r.place} className="size-12 shrink-0 object-contain drop-shadow-[0_8px_18px_rgb(0_0_0/0.5)] sm:size-16" />
                    ) : <span className={cx("flex size-11 shrink-0 items-center justify-center rounded-full text-2xl font-black sm:size-16 sm:text-4xl", medal(r.rank))}>{r.place}</span>}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-lg font-black tracking-tight sm:text-2xl xl:text-3xl">{r.name}</div>
                      {r.who && <div className="truncate text-sm font-semibold text-slate-200 sm:text-lg">{r.who}</div>}
                      <div className="truncate text-sm text-slate-400 sm:text-base">{r.sub}</div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      {r.score && <span className="tabular led text-2xl font-black leading-none sm:text-4xl">{r.score}</span>}
                      {r.label && <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-black uppercase tracking-wide sm:text-base", medal(r.rank))}>{r.label}</span>}
                    </div>
                  </li>
                ))}
              </ul>
              {panels.length > 1 && (
                <div className="mt-auto flex justify-center gap-2 pt-6">
                  {panels.map((_, i) => <span key={i} className={cx("h-2 rounded-full transition-all", i === slide % panels.length ? "w-10 bg-[var(--accent)] shadow-[0_0_12px_var(--accent)]" : "w-2 bg-white/20")} />)}
                </div>
              )}
            </div>
          ) : (
            <TvShowcase data={data} slug={slug} active={active} next={upcoming[0] ?? null} />
          )}
        </section>
      </div>
      <TvAnnouncement items={data.announcements ?? []} slide={slide} />
    </div>
  );
}

const CHIP = ["bg-sky-500/15 text-sky-200 ring-sky-400/30", "bg-amber-500/15 text-amber-200 ring-amber-400/30", "bg-fuchsia-500/15 text-fuchsia-200 ring-fuchsia-400/30"];

function TvChips({ k }: { k: string }) {
  return (
    <span className="flex shrink-0 flex-wrap gap-1.5 sm:flex-nowrap">
      {categoryLabel(k).split(" · ").map((t, i) => (
        <span key={i} className={cx("whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ring-1 ring-inset sm:px-3 sm:text-base", CHIP[i % 3])}>{t}</span>
      ))}
    </span>
  );
}
