"use client";

import { ArrowLeft, Maximize, Trophy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ENTRY_STATUS_LABEL, fmtDate, fmtScore } from "@/lib/labels";
import { categoryKey, categoryLabel } from "@/lib/scoring";
import { Spinner, cx } from "../ui";
import { later } from "@/lib/client/live";
import { usePublicEvent } from "./usePublicEvent";

export function BroadcastScreen({ slug }: { slug: string }) {
  const router = useRouter();
  const { data, error, visOf } = usePublicEvent(slug, 10000);
  const [slide, setSlide] = useState(0);
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const cancel = later(() => setNow(new Date()));
    const t = setInterval(() => { setSlide((s) => s + 1); setNow(new Date()); }, 12000);
    return () => { cancel(); clearInterval(t); };
  }, []);

  const panels = useMemo(() => {
    if (!data) return [];
    const cats = [...new Set(data.entries.map(categoryKey))].filter((k) => visOf(k) === "published");
    const out: { title: string; rows: { place: string; name: string; sub: string; score: string }[] }[] = [];
    for (const k of cats) {
      const list = data.entries.filter((e) => categoryKey(e) === k && e.computed_place != null).sort((a, b) => a.computed_place! - b.computed_place!).slice(0, 6);
      if (list.length) out.push({ title: categoryLabel(k), rows: list.map((e) => ({ place: String(e.computed_place), name: e.entry_name, sub: [e.club_name, e.placement_label].filter(Boolean).join(" · "), score: fmtScore(e.final_score ?? null, 3) })) });
    }
    const byId = new Map(data.entries.map((e) => [e.id, e]));
    for (const a of data.awards) {
      out.push({ title: `Premiu: ${a.name}`, rows: a.winners.map((id, i) => ({ place: String(i + 1), name: byId.get(id)?.entry_name ?? "", sub: byId.get(id)?.club_name ?? "", score: fmtScore(byId.get(id)?.final_score ?? null, 3) })) });
    }
    return out;
  }, [data, visOf]);

  if (!data) return <Spinner label={error || undefined} />;
  const c = data.competition;
  const idx = data.entries.findIndex((e) => e.id === c.active_entry_id);
  const active = idx >= 0 ? data.entries[idx] : null;
  const upcoming = data.entries.slice(idx + 1).filter((e) => e.status === "pending" || e.status === "reperform").slice(0, 5);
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
        ? "bg-gradient-to-br from-slate-100 to-slate-400 text-black shadow-[0_0_30px_-8px_rgb(226_232_240)]"
        : p === "3"
          ? "bg-gradient-to-br from-amber-600 to-amber-900 text-white shadow-[0_0_30px_-8px_rgb(180_83_9)]"
          : "bg-white/[0.08] text-white";

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-[#03040a] p-6 text-white xl:p-10" style={{ ["--accent" as string]: c.accent_color }}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_15%_0%,color-mix(in_srgb,var(--accent)_35%,transparent),transparent_70%),radial-gradient(50%_40%_at_100%_100%,rgb(34_211_238/0.12),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,transparent,var(--accent),#22d3ee,var(--accent),transparent)] shadow-[0_0_30px_var(--accent)]" />
      <header className="relative flex items-center gap-5">
        <button onClick={goBack} className="flex items-center gap-2 rounded-xl px-3 py-3 text-lg text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white" aria-label="Înapoi">
          <ArrowLeft className="size-7" /> <span className="hidden xl:inline">Înapoi</span>
        </button>
        {c.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.logo_url} alt="" className="size-20 rounded-2xl bg-white object-contain p-1.5 shadow-[0_0_40px_-8px_var(--accent)]" />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="led truncate text-5xl font-black tracking-tight xl:text-6xl">{c.name}</h1>
          <div className="mt-1 text-xl font-medium uppercase tracking-[0.2em] text-slate-400">{[fmtDate(c.event_date), c.location].filter(Boolean).join(" · ")}</div>
        </div>
        {c.status === "live" && (
          <span className="flex items-center gap-3 rounded-full bg-rose-600 px-5 py-2 text-2xl font-black uppercase tracking-widest shadow-[0_0_40px_-4px_rgb(225_29_72)]">
            <span className="live-dot size-3 text-white" /> Live
          </span>
        )}
        <div className="tabular rounded-2xl bg-white/[0.05] px-5 py-2 text-5xl font-bold text-slate-100 ring-1 ring-white/10">{now?.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" })}</div>
        <button onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})} className="rounded-xl p-3 text-slate-500 transition hover:bg-white/10 hover:text-white" aria-label="Ecran complet">
          <Maximize className="size-7" />
        </button>
      </header>
      <div className="relative mt-8 grid flex-1 gap-8 lg:grid-cols-[1.35fr_1fr]">
        <section className="flex flex-col gap-8">
          <div className="scanlines stage-card relative flex flex-1 flex-col justify-center overflow-hidden rounded-[2rem] border-2 p-10">
            <div className="flex items-center gap-4 text-3xl font-black uppercase tracking-[0.3em] text-white/90">
              <span className="h-10 w-2 rounded-full bg-[var(--accent)] shadow-[0_0_24px_var(--accent)]" /> Acum pe scenă
            </div>
            {active ? (
              <div key={active.id} className="reveal">
                <div className="mt-8 flex items-center gap-8">
                  <span className="tabular rounded-3xl bg-[var(--accent)] px-8 py-4 text-8xl font-black shadow-[inset_0_2px_0_rgb(255_255_255/0.3),0_0_80px_-10px_var(--accent)]">#{active.start_number ?? "—"}</span>
                  <div className="min-w-0">
                    <div className="led text-7xl font-black leading-[1.05] tracking-tight">{active.entry_name}</div>
                    {active.participants.length > 1 && <div className="mt-3 text-3xl text-slate-300">{active.participants.join(", ")}</div>}
                  </div>
                </div>
                <div className="mt-8 text-4xl font-semibold text-slate-200">{[active.club_name, categoryLabel(categoryKey(active))].filter(Boolean).join(" · ")}</div>
                <div className="mt-3 text-2xl font-medium uppercase tracking-widest text-[var(--accent)] [filter:brightness(1.5)]">{ENTRY_STATUS_LABEL[active.status]}</div>
              </div>
            ) : (
              <div className="mt-8 text-5xl font-bold text-slate-500">Pauză — revenim în curând</div>
            )}
          </div>
          {upcoming.length > 0 && (
            <div className="glass rounded-[2rem] p-7">
              <div className="mb-4 text-2xl font-black uppercase tracking-[0.3em] text-slate-400">Urmează</div>
              <ul className="flex flex-col gap-3">
                {upcoming.map((e, i) => (
                  <li key={e.id} className={cx("reveal flex items-center gap-5 text-3xl", i === 0 ? "font-bold text-white" : "text-slate-400")} style={{ ["--d" as string]: `${i * 90}ms` }}>
                    <span className={cx("tabular w-28 rounded-xl py-1 text-center", i === 0 ? "bg-white/10 ring-1 ring-[var(--accent)]" : "")}>#{e.start_number ?? "—"}</span>
                    <span className="flex-1 truncate">{e.entry_name}</span>
                    <span className="truncate text-2xl text-slate-500">{e.club_name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <section className="glass flex flex-col rounded-[2rem] p-7">
          {panel ? (
            <div key={slide} className="flex flex-1 flex-col">
              <div className="reveal mb-6 flex items-center gap-4 text-4xl font-black tracking-tight">
                <Trophy className="size-11 text-amber-300 drop-shadow-[0_0_16px_rgb(251_191_36/0.8)]" /> <span className="led truncate">{panel.title}</span>
              </div>
              <ul className="flex flex-col gap-4">
                {panel.rows.map((r, i) => (
                  <li key={i} className={cx("reveal flex items-center gap-5 rounded-2xl p-4 ring-1", r.place === "1" ? "bg-amber-400/10 ring-amber-300/40" : "bg-white/[0.04] ring-white/10")} style={{ ["--d" as string]: `${200 + i * 140}ms` }}>
                    <span className={cx("flex size-16 shrink-0 items-center justify-center rounded-full text-4xl font-black", medal(r.place))}>{r.place}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-3xl font-bold">{r.name}</div>
                      <div className="truncate text-xl text-slate-400">{r.sub}</div>
                    </div>
                    <span className="tabular led text-4xl font-black">{r.score}</span>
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
            <div className="m-auto flex flex-col items-center gap-5 text-center">
              <Trophy className="size-24 text-amber-300/60 drop-shadow-[0_0_30px_rgb(251_191_36/0.5)]" />
              <div className="text-3xl font-semibold text-slate-400">Rezultatele vor fi afișate după publicare.</div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
