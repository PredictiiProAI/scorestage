"use client";

import { Coffee, Info, Megaphone, PartyPopper, X } from "lucide-react";
import { useEffect, useState } from "react";
import { later } from "@/lib/client/live";
import { TONE_LABEL, type Announcement, type Tone } from "@/lib/announce";
import { cx } from "../ui";

export const TONE_STYLE: Record<Tone, { grad: string; glow: string; text: string; Icon: typeof Info }> = {
  fun: { grad: "linear-gradient(135deg,#d946ef,#f43f5e 60%,#f59e0b)", glow: "#e879f9", text: "text-fuchsia-300", Icon: PartyPopper },
  info: { grad: "linear-gradient(135deg,#6366f1,#0ea5e9)", glow: "#818cf8", text: "text-sky-300", Icon: Info },
  break: { grad: "linear-gradient(135deg,#f59e0b,#f97316)", glow: "#fbbf24", text: "text-amber-300", Icon: Coffee },
  important: { grad: "linear-gradient(135deg,#f43f5e,#e11d48)", glow: "#fb7185", text: "text-rose-300", Icon: Megaphone },
};

const time = (iso: string) => new Date(iso).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bucharest" });

function Glow({ color, big }: { color: string; big?: boolean }) {
  return (
    <>
      <span aria-hidden className={cx("pointer-events-none absolute -left-8 top-1/2 -translate-y-1/2 rounded-full opacity-30 blur-3xl", big ? "size-56" : "size-36")} style={{ background: color }} />
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px opacity-70" style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }} />
    </>
  );
}

export function AnnouncementBanner({ a, onClose, className }: { a: Pick<Announcement, "text" | "tone"> & { created_at?: string }; onClose?: () => void; className?: string }) {
  const s = TONE_STYLE[a.tone];
  return (
    <div role="status" className={cx("glass enter relative flex items-center gap-3 overflow-hidden p-3 pr-2 sm:gap-4 sm:p-3.5", className)}>
      <Glow color={s.glow} />
      <span className="on-solid relative flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-lg ring-1 ring-inset ring-white/25" style={{ background: s.grad, boxShadow: `0 8px 24px -8px ${s.glow}` }}>
        <s.Icon className="size-[18px]" />
      </span>
      <div className="relative min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold">
          <span className="relative flex size-1.5"><span className="absolute inline-flex size-full animate-ping rounded-full opacity-60" style={{ background: s.glow }} /><span className="relative inline-flex size-1.5 rounded-full" style={{ background: s.glow }} /></span>
          <span className={cx("uppercase tracking-[0.14em]", s.text)}>{TONE_LABEL[a.tone]}</span>
          {a.created_at && <span className="text-slate-500">· {time(a.created_at)}</span>}
        </div>
        <div className="mt-0.5 break-words text-[15px] font-semibold leading-snug tracking-tight text-white">{a.text}</div>
      </div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Ascunde anunțul" className="relative flex size-8 shrink-0 items-center justify-center self-start rounded-full text-slate-500 transition hover:bg-white/[0.08] hover:text-white">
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
    <div key={a.id} className="glass reveal relative mt-4 flex items-center gap-4 overflow-hidden px-5 py-3 sm:gap-6 sm:px-7 sm:py-4">
      <Glow color={s.glow} big />
      <span className="on-solid relative flex size-12 shrink-0 items-center justify-center rounded-2xl text-white ring-1 ring-inset ring-white/25 sm:size-14" style={{ background: s.grad, boxShadow: `0 12px 40px -10px ${s.glow}` }}>
        <s.Icon className="size-6 sm:size-7" />
      </span>
      <div className="relative min-w-0 flex-1">
        <div className={cx("text-xs font-bold uppercase tracking-[0.25em] sm:text-sm", s.text)}>{TONE_LABEL[a.tone]}</div>
        <div className="line-clamp-2 text-2xl font-black leading-tight tracking-tight text-white sm:text-[2.1rem]">{a.text}</div>
      </div>
      {items.length > 1 && <span className="tabular relative shrink-0 rounded-full bg-white/[0.06] px-3 py-1 text-base font-bold text-slate-300 ring-1 ring-inset ring-white/10 sm:text-lg">{(slide % items.length) + 1}/{items.length}</span>}
    </div>
  );
}
