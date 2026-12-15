"use client";

import { useEffect, useState } from "react";
import { categoryKey, categoryLabel } from "@/lib/scoring";
import type { Entry } from "@/lib/types";
import type { PublicData } from "./usePublicEvent";
import { useQr } from "../PublicQr";
import { cx } from "../ui";

const DONE = new Set(["completed", "dns"]);
const SLIDE_MS = 9000;

/** Panou animat pentru TV cât timp rezultatele nu sunt publice: nu arată nicio notă. */
export function TvShowcase({ data, slug, active, next }: { data: PublicData; slug: string; active: Entry | null; next: Entry | null }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((x) => x + 1), SLIDE_MS);
    return () => clearInterval(t);
  }, []);
  const total = data.entries.length;
  const done = data.entries.filter((e) => DONE.has(e.status)).length;
  const jury = data.seats.filter((s) => s.judge_name).sort((a, b) => a.seat_number - b.seat_number);
  if (total > 0 && done === total) return <Finale />;

  const slides: { key: string; node: React.ReactNode }[] = [
    { key: "progress", node: <Progress data={data} active={active} next={next} done={done} total={total} /> },
    { key: "stats", node: <Stats data={data} /> },
    ...(next ? [{ key: "next", node: <NextUp e={next} live={!!active} /> }] : []),
    ...(jury.length ? [{ key: "jury", node: <Jury seats={jury} /> }] : []),
    ...(data.competition.screen_qr ? [{ key: "qr", node: <Qr slug={slug} /> }] : []),
  ];
  const cur = i % slides.length;
  return (
    <div className="flex flex-1 flex-col">
      <div key={`${slides[cur].key}-${i}`} className="reveal flex flex-1 flex-col">{slides[cur].node}</div>
      <div className="mt-6 flex items-center justify-center gap-2">
        {slides.map((s, k) => (
          <span key={s.key} className={cx("h-2 overflow-hidden rounded-full bg-white/15 transition-all", k === cur ? "w-14" : "w-2")}>
            {k === cur && <span key={i} className="block h-full rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent)] [animation:tv-fill_var(--ms)_linear_both]" style={{ ["--ms" as string]: `${SLIDE_MS}ms` }} />}
          </span>
        ))}
      </div>
    </div>
  );
}

function Kicker({ art, children }: { art: string; children: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-center gap-4 text-lg font-black uppercase tracking-[0.25em] text-slate-300 sm:text-2xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/${art}.webp`} alt="" className="size-12 object-contain drop-shadow-[0_8px_20px_rgb(0_0_0/0.5)] sm:size-16" />
      {children}
    </div>
  );
}

function useCountUp(target: number, ms = 1400) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Progress({ data, active, next, done, total }: { data: PublicData; active: Entry | null; next: Entry | null; done: number; total: number }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setP(total ? done / total : 0));
    return () => cancelAnimationFrame(id);
  }, [done, total]);
  const shown = useCountUp(done);
  const R = 88;
  const C = 2 * Math.PI * R;
  const order: string[] = [];
  const cats = new Map<string, { n: number; d: number }>();
  for (const e of [...data.entries].sort((a, b) => a.run_order - b.run_order)) {
    const k = categoryKey(e);
    if (!cats.has(k)) { cats.set(k, { n: 0, d: 0 }); order.push(k); }
    const g = cats.get(k)!;
    g.n++;
    if (DONE.has(e.status)) g.d++;
  }
  const nowKey = active ? categoryKey(active) : next ? categoryKey(next) : null;
  const catNo = nowKey ? order.indexOf(nowKey) + 1 : 0;
  return (
    <>
      <Kicker art="stage">Progresul galei</Kicker>
      <div className="flex flex-1 flex-col items-center justify-center gap-8">
        <div className="relative size-56 xl:size-64">
          <svg viewBox="0 0 200 200" className="size-full -rotate-90">
            <circle cx="100" cy="100" r={R} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="14" />
            <circle cx="100" cy="100" r={R} fill="none" stroke="var(--accent)" strokeWidth="14" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - p)} className="transition-[stroke-dashoffset] duration-[1600ms] ease-out [filter:drop-shadow(0_0_10px_var(--accent))]" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular led text-6xl font-black xl:text-7xl">{shown}</span>
            <span className="text-lg font-semibold text-slate-400 xl:text-xl">din {total} dansuri</span>
          </div>
        </div>
        {nowKey && (
          <div className="text-center">
            <div className="text-base font-bold uppercase tracking-[0.2em] text-slate-400 xl:text-lg">{active ? "Categoria în desfășurare" : "Urmează categoria"} · {catNo}/{order.length}</div>
            <div className="mt-2 text-2xl font-black xl:text-4xl">{categoryLabel(nowKey)}</div>
          </div>
        )}
        <div className="flex w-full gap-1">
          {order.map((k) => {
            const g = cats.get(k)!;
            return (
              <span key={k} className={cx("h-3 overflow-hidden rounded-full bg-white/10", k === nowKey && "ring-2 ring-white/60")} style={{ flex: g.n }}>
                <span className="block h-full bg-[var(--accent)] transition-all duration-1000" style={{ width: `${(g.d / g.n) * 100}%` }} />
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
}

function Stat({ n, label, art, d }: { n: number; label: string; art: string; d: number }) {
  const v = useCountUp(n);
  return (
    <div className="reveal flex flex-col items-center gap-2 rounded-3xl bg-white/[0.04] p-5 ring-1 ring-white/10" style={{ ["--d" as string]: `${d}ms` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/art/${art}.webp`} alt="" className="size-14 object-contain xl:size-16" />
      <span className="tabular led text-5xl font-black xl:text-6xl">{v}</span>
      <span className="text-base font-semibold uppercase tracking-wider text-slate-400 xl:text-lg">{label}</span>
    </div>
  );
}

function Stats({ data }: { data: PublicData }) {
  const athletes = data.entries.reduce((s, e) => s + Math.max(1, e.participants.filter((x) => x.trim()).length), 0);
  const clubs = new Set(data.entries.map((e) => e.club_name?.trim().toLowerCase()).filter(Boolean)).size;
  const cats = new Set(data.entries.map(categoryKey)).size;
  return (
    <>
      <Kicker art="group">Gala în cifre</Kicker>
      <div className="grid flex-1 grid-cols-2 content-center gap-4 xl:gap-6">
        <Stat n={athletes} label="Sportivi" art="acro" d={0} />
        <Stat n={data.entries.length} label="Dansuri" art="solo" d={120} />
        <Stat n={clubs} label="Cluburi" art="duet" d={240} />
        <Stat n={cats} label="Categorii" art="medal" d={360} />
      </div>
    </>
  );
}

function NextUp({ e, live }: { e: Entry; live: boolean }) {
  return (
    <>
      <Kicker art="pause">{live ? "Se pregătește" : "Pregătiți-vă"}</Kicker>
      <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <span className="tabular rounded-3xl bg-white/10 px-7 py-3 text-6xl font-black ring-2 ring-[var(--accent)] shadow-[0_0_60px_-12px_var(--accent)]">#{e.start_number ?? "—"}</span>
        <div className="led text-4xl font-black leading-tight [text-wrap:balance] xl:text-5xl">{e.entry_name}</div>
        {e.club_name && <div className="text-2xl font-bold text-[var(--accent)] [filter:brightness(1.6)] [text-wrap:balance] xl:text-3xl">{e.club_name}</div>}
        {e.coach_name && <div className="text-xl text-slate-400 xl:text-2xl">Antrenor: {e.coach_name}</div>}
        <div className="text-xl font-semibold text-slate-300 xl:text-2xl">{categoryLabel(categoryKey(e))}</div>
        <div className="mt-2 text-lg font-bold uppercase tracking-[0.3em] text-slate-500">urcă în curând pe scenă</div>
      </div>
    </>
  );
}

function Jury({ seats }: { seats: PublicData["seats"] }) {
  return (
    <>
      <Kicker art="jury">Juriul galei</Kicker>
      <ul className="flex flex-1 flex-col justify-center gap-4">
        {seats.map((s, k) => (
          <li key={s.id} className="reveal flex items-center gap-5 rounded-3xl bg-white/[0.04] p-5 ring-1 ring-white/10" style={{ ["--d" as string]: `${k * 150}ms` }}>
            <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-2xl font-black shadow-[0_0_30px_-6px_var(--accent)]">J{s.seat_number}</span>
            <span className="min-w-0">
              <span className="block truncate text-3xl font-black">{s.judge_name}</span>
              {s.judge_title && <span className="block truncate text-lg text-slate-400 xl:text-xl">{s.judge_title}</span>}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Qr({ slug }: { slug: string }) {
  const img = useQr(slug, 520);
  return (
    <>
      <Kicker art="medal">Urmăriți pe telefon</Kicker>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {img && <img src={img} alt="Cod QR pagina publică" className="size-64 rounded-3xl bg-white p-3 shadow-[0_0_80px_-10px_var(--accent)] xl:size-72" />}
        <div className="text-3xl font-black [text-wrap:balance] xl:text-4xl">Scanează codul</div>
        <div className="text-xl text-slate-400 [text-wrap:balance] xl:text-2xl">Ordinea de intrare, cine e pe scenă și, după premiere, rezultatele</div>
      </div>
    </>
  );
}

function Finale() {
  return (
    <div className="m-auto flex flex-col items-center gap-8 text-center">
      <div className="relative">
        <span className="absolute inset-0 -z-10 rounded-full bg-amber-400/40 blur-3xl [animation:breathe_3s_ease-in-out_infinite]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/art/trophy.webp" alt="" className="size-52 object-contain drop-shadow-[0_0_50px_rgb(251_191_36/0.7)] [animation:tv-float_4s_ease-in-out_infinite] xl:size-64" />
      </div>
      <div className="text-lg font-black uppercase tracking-[0.35em] text-amber-300 xl:text-2xl">Toate dansurile s-au încheiat</div>
      <div className="led text-4xl font-black leading-tight [text-wrap:balance] xl:text-6xl">Festivitatea de premiere urmează</div>
      <div className="text-xl text-slate-400 xl:text-2xl">Juriul deliberează. Rămâneți alături de noi!</div>
    </div>
  );
}
