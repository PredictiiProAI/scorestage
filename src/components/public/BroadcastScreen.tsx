"use client";

import { Maximize, Trophy } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ENTRY_STATUS_LABEL, fmtDate, fmtScore } from "@/lib/labels";
import { categoryKey, categoryLabel } from "@/lib/scoring";
import { Spinner, cx } from "../ui";
import { later } from "@/lib/client/live";
import { usePublicEvent } from "./usePublicEvent";

export function BroadcastScreen({ slug }: { slug: string }) {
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

  return (
    <div className="no-overscroll flex min-h-dvh flex-col bg-black p-6 text-white" style={{ ["--accent" as string]: c.accent_color }}>
      <header className="flex items-center gap-4">
        {c.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.logo_url} alt="" className="size-16 rounded-xl bg-white object-contain p-1" />
        )}
        <div className="flex-1">
          <h1 className="text-4xl font-black">{c.name}</h1>
          <div className="text-lg text-slate-400">{[fmtDate(c.event_date), c.location].filter(Boolean).join(" · ")}</div>
        </div>
        <div className="tabular text-4xl font-bold text-slate-300">{now?.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" })}</div>
        <button onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})} className="rounded-lg p-2 text-slate-500 hover:bg-slate-900" aria-label="Ecran complet">
          <Maximize className="size-6" />
        </button>
      </header>
      <div className="mt-6 grid flex-1 gap-6 lg:grid-cols-[1.3fr_1fr]">
        <section className="flex flex-col gap-6">
          <div className="flex flex-1 flex-col justify-center rounded-3xl border-4 border-[var(--accent)] bg-slate-950 p-8">
            <div className="text-2xl font-bold uppercase tracking-widest text-[var(--accent)]">Acum pe scenă</div>
            {active ? (
              <>
                <div className="mt-4 flex items-center gap-6">
                  <span className="tabular rounded-2xl bg-[var(--accent)] px-6 py-3 text-7xl font-black">#{active.start_number ?? "—"}</span>
                  <div className="min-w-0">
                    <div className="text-6xl font-black leading-tight">{active.entry_name}</div>
                    {active.participants.length > 1 && <div className="mt-2 text-2xl text-slate-300">{active.participants.join(", ")}</div>}
                  </div>
                </div>
                <div className="mt-6 text-3xl text-slate-300">{[active.club_name, categoryLabel(categoryKey(active))].filter(Boolean).join(" · ")}</div>
                <div className="mt-2 text-xl text-slate-500">{ENTRY_STATUS_LABEL[active.status]}</div>
              </>
            ) : (
              <div className="mt-4 text-4xl text-slate-500">Pauză — revenim în curând</div>
            )}
          </div>
          {upcoming.length > 0 && (
            <div className="rounded-3xl bg-slate-950 p-6">
              <div className="mb-3 text-xl font-bold uppercase tracking-widest text-slate-400">Urmează</div>
              <ul className="flex flex-col gap-2">
                {upcoming.map((e, i) => (
                  <li key={e.id} className={cx("flex items-center gap-4 text-2xl", i === 0 ? "font-bold" : "text-slate-400")}>
                    <span className="tabular w-20 text-right">#{e.start_number ?? "—"}</span>
                    <span className="flex-1 truncate">{e.entry_name}</span>
                    <span className="truncate text-lg text-slate-500">{e.club_name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
        <section className="flex flex-col rounded-3xl bg-slate-950 p-6">
          {panel ? (
            <>
              <div className="mb-4 flex items-center gap-3 text-3xl font-bold"><Trophy className="size-8 text-amber-400" /> {panel.title}</div>
              <ul className="flex flex-col gap-3">
                {panel.rows.map((r, i) => (
                  <li key={i} className="flex items-center gap-4 rounded-2xl bg-slate-900 p-4">
                    <span className={cx("flex size-14 items-center justify-center rounded-full text-3xl font-black", r.place === "1" ? "bg-amber-400 text-black" : r.place === "2" ? "bg-slate-300 text-black" : r.place === "3" ? "bg-amber-700" : "bg-slate-800")}>{r.place}</span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-2xl font-bold">{r.name}</div>
                      <div className="truncate text-lg text-slate-400">{r.sub}</div>
                    </div>
                    <span className="tabular text-3xl font-bold">{r.score}</span>
                  </li>
                ))}
              </ul>
              {panels.length > 1 && <div className="mt-auto pt-4 text-center text-slate-600">{(slide % panels.length) + 1} / {panels.length}</div>}
            </>
          ) : (
            <div className="m-auto text-center text-2xl text-slate-500">Rezultatele vor fi afișate după publicare.</div>
          )}
        </section>
      </div>
    </div>
  );
}
