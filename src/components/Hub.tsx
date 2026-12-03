"use client";

import { ArrowRight, BookOpen, CalendarDays, KeyRound, MapPin, MonitorPlay, Radio, Settings, Sparkles, Tv } from "lucide-react";
import { GroupIcon, JuryIcon, TrophyIcon } from "./DanceIcons";
import Link from "next/link";
import { useEffect, useState } from "react";
import { publicGet } from "@/lib/client/api";
import { COMPETITION_STATUS_LABEL, fmtDate } from "@/lib/labels";
import type { Competition } from "@/lib/types";
import { Badge, LiveBadge, Modal, Spinner, TopBar } from "./ui";

const STAFF = [
  { href: "/desk", label: "Masa tehnică", desc: "Scena, juriul, anunțuri și publicarea rezultatelor.", icon: MonitorPlay, glow: "#22d3ee" },
  { href: "/admin", label: "Administrare", desc: "Competiții, participanți, criterii, praguri și premii.", icon: Settings, glow: "#f0abfc" },
  { href: "/judge", label: "Juriu", desc: "Tabletă sau telefon pentru jurați: check-in și notare.", icon: JuryIcon, glow: "#a78bfa" },
];

function StaffAccess() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-shine inline-flex items-center gap-1.5 rounded-lg bg-white/[0.08] px-3 py-1.5 text-sm font-medium text-white ring-1 ring-white/15 transition hover:bg-white/[0.12]">
        <KeyRound className="size-4" /> Acces staff
      </button>
      <Modal open={open} onClose={() => setOpen(false)} dismissable sheet title={<span className="flex items-center gap-2"><KeyRound className="size-5 text-violet-300" /> Acces staff</span>}>
        <p className="mb-4 text-sm text-slate-400">Doar pentru organizatori și jurați. Ai nevoie de codul primit de la organizator.</p>
        <ul className="flex flex-col gap-2">
          {STAFF.map((t) => (
            <li key={t.href}>
              <Link href={t.href} className="group flex items-center gap-4 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-inset ring-white/10 transition hover:bg-white/[0.08]">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl ring-1 ring-white/15" style={{ background: `radial-gradient(circle at 30% 25%, ${t.glow}55, ${t.glow}12 70%)`, boxShadow: `0 0 30px -10px ${t.glow}` }}>
                  <t.icon className="size-6 text-white" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-white">{t.label}</span>
                  <span className="block text-sm text-slate-400">{t.desc}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
              </Link>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}

export function Hub() {
  const [list, setList] = useState<Competition[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    publicGet<{ competitions: Competition[] }>("/api/public/competitions")
      .then((r) => setList(r.competitions))
      .catch((e) => {
        setError(e.message);
        setList([]);
      });
  }, []);

  return (
    <div className="flex flex-1 flex-col">
      <TopBar>
        <Link href="/ghid" className="rounded-lg px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/[0.06] hover:text-white">Ghid</Link>
        <StaffAccess />
      </TopBar>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-14 px-4 py-12 sm:px-6 md:py-20 lg:px-8">
        <section className="relative flex flex-col items-center text-center">
          <div className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-80 w-[min(900px,100%)] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(124_58_237/0.35),transparent)] blur-2xl" />
          <div className="enter glow-border is-on relative inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-slate-200 backdrop-blur">
            <span className="live-dot text-rose-400" />
            Platformă Live de Jurizare &amp; Competiții
            <Sparkles className="size-3.5 text-violet-300" />
          </div>
          <h1 className="enter mt-7 text-5xl font-black leading-[1.02] tracking-tight text-white sm:text-6xl md:text-7xl" style={{ ["--d" as string]: "80ms" }}>
            Fiecare notă, <br className="hidden sm:block" />
            live pe <span className="text-gradient">ScoreStage</span>
          </h1>
          <p className="enter mt-6 max-w-2xl text-base text-slate-400 md:text-lg" style={{ ["--d" as string]: "160ms" }}>
            Urmărește competițiile în timp real: cine e pe scenă, ordinea de intrare și cât mai e până la dansul tău. Fără cont, de pe telefon, tabletă sau TV.
          </p>
          <div className="enter mt-8 flex flex-wrap items-center justify-center gap-3" style={{ ["--d" as string]: "240ms" }}>
            <a href="#competitii" className="btn-shine inline-flex h-12 items-center gap-2 rounded-xl bg-[linear-gradient(135deg,#7c3aed,#4f46e5_55%,#0891b2)] px-6 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_14px_40px_-12px_#7c3aed] transition active:scale-[0.98]">
              <Radio className="size-4" /> Evenimente live <ArrowRight className="size-4" />
            </a>
            <Link href="/ghid" className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-6 font-medium text-slate-200 backdrop-blur transition hover:border-white/20 hover:bg-white/[0.08]">
              <BookOpen className="size-4" /> Ghid pentru spectatori
            </Link>
          </div>
          <div className="enter mt-10 flex items-end gap-1.5" style={{ ["--d" as string]: "320ms" }} aria-hidden>
            {[18, 30, 46, 64, 46, 30, 18].map((h, i) => (
              <span key={i} className="w-2 rounded-full bg-[linear-gradient(180deg,#22d3ee,#7c3aed)] opacity-70" style={{ height: h, animation: `breathe ${1.4 + i * 0.15}s ease-in-out ${i * 0.1}s infinite` }} />
            ))}
          </div>
        </section>


        <section id="competitii" className="flex scroll-mt-20 flex-col gap-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white"><TrophyIcon className="size-7" /> Competiții</h2>
              <p className="text-sm text-slate-500">Evenimente publice: ordinea de intrare live și rezultatele, după premiere.</p>
            </div>
          </div>
          {list === null ? (
            <Spinner />
          ) : list.length === 0 ? (
            <div className="glass enter flex flex-col items-center gap-4 px-6 py-14 text-center">
              <div className="relative">
                <div className="absolute inset-0 -z-10 rounded-full bg-amber-400/30 blur-2xl" />
                <span className="flex size-20 items-center justify-center rounded-3xl bg-[radial-gradient(circle_at_30%_25%,rgb(252_211_77/0.45),rgb(124_58_237/0.15)_70%)] ring-1 ring-white/15">
                  <TrophyIcon className="size-12 drop-shadow-[0_0_12px_rgb(252_211_77/0.6)]" />
                </span>
              </div>
              <div>
                <div className="text-lg font-semibold text-white">{error ? "Nu am putut încărca evenimentele" : "Nicio competiție publică încă"}</div>
                <p className="mt-1 max-w-md text-sm text-slate-400">{error || "Competițiile apar aici când organizatorul le pornește."}</p>
              </div>
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {list.map((c, i) => (
                <li key={c.id} className="enter" style={{ ["--d" as string]: `${i * 60}ms` }}>
                  <div className="glass glass-hover group relative overflow-hidden p-5" style={{ ["--accent" as string]: c.accent_color }}>
                    <span className="absolute inset-y-0 left-0 w-1" style={{ background: `linear-gradient(180deg, ${c.accent_color}, transparent)`, boxShadow: `0 0 18px ${c.accent_color}` }} />
                    <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full opacity-25 blur-3xl transition group-hover:opacity-40" style={{ background: c.accent_color }} />
                    <div className="flex items-start gap-4">
                      {c.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.logo_url} alt="" className="size-12 rounded-xl bg-white/90 object-contain p-1" />
                      ) : (
                        <span className="flex size-12 items-center justify-center rounded-xl ring-1 ring-white/10" style={{ background: `${c.accent_color}33` }}>
                          <GroupIcon className="size-6 text-white/80" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <Link href={`/e/${c.slug}`} className="truncate text-lg font-semibold text-white after:absolute after:inset-0">{c.name}</Link>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-300">
                          {c.event_date && <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 ring-1 ring-white/10"><CalendarDays className="size-3" /> {fmtDate(c.event_date)}</span>}
                          {c.location && <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 ring-1 ring-white/10"><MapPin className="size-3" /> {c.location}</span>}
                        </div>
                      </div>
                      {c.status === "live" ? <LiveBadge /> : <Badge>{COMPETITION_STATUS_LABEL[c.status]}</Badge>}
                    </div>
                    <div className="relative z-10 mt-4 flex gap-2">
                      <Link href={`/e/${c.slug}`} className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.07] px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/10 transition hover:bg-white/[0.12]">
                        <TrophyIcon className="size-4" /> Rezultate
                      </Link>
                      <Link href={`/e/${c.slug}/screen`} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 ring-1 ring-white/10 transition hover:bg-white/[0.07] hover:text-white">
                        <Tv className="size-3.5" /> Ecran TV
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <footer className="border-t border-white/[0.06] py-6 text-center text-xs text-slate-600">ScoreStage · PWA — se instalează pe tabletă, telefon sau desktop.</footer>
    </div>
  );
}
