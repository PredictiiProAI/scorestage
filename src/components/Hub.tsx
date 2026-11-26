"use client";

import { CalendarDays, Gavel, MapPin, MonitorPlay, Settings, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { publicGet } from "@/lib/client/api";
import { COMPETITION_STATUS_LABEL, fmtDate } from "@/lib/labels";
import type { Competition } from "@/lib/types";
import { Badge, Card, Spinner } from "./ui";

const TILES = [
  { href: "/judge", label: "Juriu", desc: "Tabletă de jurizare: check-in, note, departajări.", icon: Gavel },
  { href: "/desk", label: "Masa tehnică", desc: "Ordine de intrare, progres juriu, publicare rezultate.", icon: MonitorPlay },
  { href: "/admin", label: "Administrare", desc: "Competiții, regulamente, criterii, participanți.", icon: Settings },
];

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
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 md:p-8">
      <header className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon.svg" alt="" className="size-12" />
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">ScoreStage</h1>
          <p className="text-sm text-slate-400">Jurizare live pentru orice competiție: sport, dans, acrobatică, gimnastică, talent.</p>
        </div>
      </header>

      <div className="grid gap-3 md:grid-cols-3">
        {TILES.map((t) => (
          <Link key={t.href} href={t.href} className="group rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-[var(--accent)]">
            <t.icon className="mb-2 size-7 text-[var(--accent)]" />
            <div className="font-semibold">{t.label}</div>
            <div className="text-sm text-slate-400">{t.desc}</div>
          </Link>
        ))}
      </div>

      <Card title={<span className="flex items-center gap-2"><Trophy className="size-5" /> Competiții</span>}>
        {list === null ? (
          <Spinner />
        ) : list.length === 0 ? (
          <p className="text-sm text-slate-400">{error || "Nicio competiție publică momentan."}</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {list.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/e/${c.slug}`}
                  className="flex items-center gap-3 rounded-lg border border-slate-800 p-3 hover:border-slate-600"
                  style={{ borderLeft: `4px solid ${c.accent_color}` }}
                >
                  {c.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.logo_url} alt="" className="size-10 rounded object-contain" />
                  ) : (
                    <Users className="size-10 rounded bg-slate-800 p-2 text-slate-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="flex flex-wrap gap-x-3 text-xs text-slate-400">
                      {c.event_date && (
                        <span className="flex items-center gap-1"><CalendarDays className="size-3" /> {fmtDate(c.event_date)}</span>
                      )}
                      {c.location && <span className="flex items-center gap-1"><MapPin className="size-3" /> {c.location}</span>}
                    </div>
                  </div>
                  <Badge className={c.status === "live" ? "bg-emerald-600 text-white" : undefined}>{COMPETITION_STATUS_LABEL[c.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <footer className="mt-auto text-center text-xs text-slate-600">ScoreStage · PWA — se poate instala pe tabletă, telefon sau desktop.</footer>
    </main>
  );
}
