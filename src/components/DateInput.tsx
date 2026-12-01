"use client";

import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "./ui";

const MONTHS = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
const DAYS = ["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const parse = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};

/** Selector de dată în română, în tema aplicației. Valoare: „YYYY-MM-DD” sau „”. */
export function DateInput({ value, onChange, placeholder = "Alege data" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const sel = parse(value);
  const now = new Date();
  const today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  const [open, setOpen] = useState(false);
  const [view, setView] = useState({ y: sel?.y ?? now.getFullYear(), m: sel?.m ?? now.getMonth() });
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e.type === "keydown" && (e as KeyboardEvent).key !== "Escape") return;
      if (e.type === "pointerdown" && (pop.current?.contains(e.target as Node) || btn.current?.contains(e.target as Node))) return;
      setOpen(false);
    };
    const reflow = () => setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    window.addEventListener("resize", reflow);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
      window.removeEventListener("resize", reflow);
    };
  }, [open]);

  const toggle = () => {
    if (open) return setOpen(false);
    const r = btn.current!.getBoundingClientRect();
    const h = 340;
    setPos({ left: Math.min(r.left, window.innerWidth - 300), top: r.bottom + h + 8 > window.innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6 });
    setView({ y: sel?.y ?? now.getFullYear(), m: sel?.m ?? now.getMonth() });
    setOpen(true);
  };
  const shift = (d: number) => setView(({ y, m }) => ({ y: y + Math.floor((m + d) / 12), m: (m + d + 12) % 12 }));
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const first = (new Date(view.y, view.m, 1).getDay() + 6) % 7;
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={toggle}
        className={cx(
          "flex w-full items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-left text-base shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)] transition focus:border-[var(--accent)] focus:outline-none focus:ring-4 focus:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)] md:text-sm",
          open && "border-[var(--accent)]",
        )}
      >
        <CalendarDays className="size-4 shrink-0 text-slate-400" />
        <span className={cx("flex-1 truncate", sel ? "text-slate-100" : "text-slate-500")}>{sel ? `${sel.d} ${MONTHS[sel.m]} ${sel.y}` : placeholder}</span>
        {sel && (
          <span role="button" tabIndex={-1} aria-label="Șterge data" onClick={(e) => { e.stopPropagation(); onChange(""); }} className="rounded-md p-0.5 text-slate-500 hover:bg-white/10 hover:text-white">
            <X className="size-3.5" />
          </span>
        )}
      </button>
      {open && pos && createPortal(
        <div ref={pop} style={{ top: pos.top, left: pos.left, background: "var(--color-panel)" }} className="enter fixed z-[70] w-[288px] rounded-2xl border border-white/15 p-3 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8),0_20px_60px_-30px_var(--accent)]">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => shift(-1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Luna anterioară"><ChevronLeft className="size-4" /></button>
            <span className="text-sm font-semibold capitalize text-white">{MONTHS[view.m]} {view.y}</span>
            <button type="button" onClick={() => shift(1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Luna următoare"><ChevronRight className="size-4" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {DAYS.map((d) => <span key={d} className="py-1 text-[11px] font-medium uppercase tracking-wide text-slate-500">{d}</span>)}
            {cells.map((d, i) => {
              if (!d) return <span key={i} />;
              const v = iso(view.y, view.m, d);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => pick(v)}
                  className={cx(
                    "tabular h-9 rounded-lg text-sm transition",
                    v === value ? "bg-[var(--accent)] font-semibold text-white shadow-[0_6px_20px_-6px_var(--accent)]" : "text-slate-200 hover:bg-white/10",
                    v === today && v !== value && "ring-1 ring-inset ring-[var(--accent)]",
                  )}
                >
                  {d}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-sm">
            <button type="button" onClick={() => pick("")} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/10 hover:text-white">Șterge</button>
            <button type="button" onClick={() => pick(today)} className="rounded-lg px-2 py-1 font-medium text-[var(--accent)] hover:bg-white/10">Azi</button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
