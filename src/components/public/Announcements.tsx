"use client";

import { Coffee, Info, Megaphone, PartyPopper, X } from "lucide-react";
import { useEffect, useState } from "react";
import { later } from "@/lib/client/live";
import type { Announcement, Tone } from "@/lib/announce";
import { cx } from "../ui";

export const TONE_STYLE: Record<Tone, { bg: string; glow: string; Icon: typeof Info }> = {
  fun: { bg: "bg-[linear-gradient(110deg,#c026d3,#db2777_45%,#f59e0b)]", glow: "shadow-[0_18px_50px_-18px_#db2777]", Icon: PartyPopper },
  info: { bg: "bg-[linear-gradient(110deg,#2563eb,#7c3aed)]", glow: "shadow-[0_18px_50px_-18px_#4f46e5]", Icon: Info },
  break: { bg: "bg-[linear-gradient(110deg,#d97706,#ea580c)]", glow: "shadow-[0_18px_50px_-18px_#ea580c]", Icon: Coffee },
  important: { bg: "bg-[linear-gradient(110deg,#e11d48,#dc2626)]", glow: "shadow-[0_18px_50px_-18px_#e11d48]", Icon: Megaphone },
};

const time = (iso: string) => new Date(iso).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" });

export function AnnouncementBanner({ a, onClose, className }: { a: Pick<Announcement, "text" | "tone"> & { created_at?: string }; onClose?: () => void; className?: string }) {
  const s = TONE_STYLE[a.tone];
  return (
    <div role="status" className={cx("btn-shine enter relative flex items-center gap-3 overflow-hidden rounded-2xl p-3 pr-2 text-white sm:p-4", s.bg, s.glow, className)}>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/20 ring-1 ring-inset ring-white/30"><s.Icon className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-black uppercase tracking-[0.22em] text-white/75">Anunț{a.created_at ? ` · ${time(a.created_at)}` : ""}</div>
        <div className="break-words text-[15px] font-bold leading-snug sm:text-base">{a.text}</div>
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Ascunde anunțul" className="flex size-9 shrink-0 items-center justify-center self-start rounded-full text-white/80 transition hover:bg-white/15 hover:text-white">
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

export function PublicAnnouncements({ items, slug }: { items: Announcement[]; slug: string }) {
  const key = `ss_ann_hidden_${slug}`;
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(
    () =>
      later(() => {
        try {
          const v = JSON.parse(localStorage.getItem(key) ?? "[]");
          if (Array.isArray(v)) setHidden(v);
        } catch {}
      }),
    [key],
  );
  const hide = (id: string) =>
    setHidden((h) => {
      const next = [...h, id].slice(-50);
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  const shown = [...items].reverse().filter((a) => !hidden.includes(a.id));
  if (!shown.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {shown.map((a) => <AnnouncementBanner key={a.id} a={a} onClose={() => hide(a.id)} />)}
    </div>
  );
}

export function TvAnnouncement({ items, slide }: { items: Announcement[]; slide: number }) {
  if (!items.length) return null;
  const a = items[slide % items.length];
  const s = TONE_STYLE[a.tone];
  return (
    <div key={a.id} className={cx("btn-shine reveal relative mt-4 flex items-center gap-4 overflow-hidden rounded-[2rem] px-5 py-3 sm:gap-6 sm:px-8 sm:py-4", s.bg, s.glow)}>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-inset ring-white/30 sm:size-16"><s.Icon className="size-7 sm:size-9" /></span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-black uppercase tracking-[0.3em] text-white/75 sm:text-base">Anunț</div>
        <div className="led line-clamp-2 text-2xl font-black leading-tight tracking-tight sm:text-4xl">{a.text}</div>
      </div>
      {items.length > 1 && <span className="tabular shrink-0 rounded-full bg-black/20 px-3 py-1 text-base font-bold sm:text-xl">{(slide % items.length) + 1}/{items.length}</span>}
    </div>
  );
}
