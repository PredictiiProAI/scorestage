"use client";

import { ChevronRight } from "lucide-react";
import { FormatIcon } from "./DanceIcons";
import { useEffect, useState } from "react";
import { members, membersShort } from "@/lib/labels";
import type { Entry } from "@/lib/types";
import { Modal, cx } from "./ui";

const SPOT_MS = 2800;

/** One athlete at a time with a fade in / hold / fade out, for a group that is performing. */
export function NameSpotlight({ items, big, className }: { items: string[]; big?: boolean; className?: string }) {
  const { page: i } = usePager(items.length, 1, SPOT_MS);
  return (
    <div className={cx("min-w-0", className)} aria-label={items.join(", ")} style={{ ["--spot" as string]: `${SPOT_MS}ms` }}>
      <div className="flex items-center gap-3">
        <div key={i} className={cx("spot flex min-w-0 flex-1 items-center", big ? "gap-4" : "min-h-[3.5rem] gap-2.5")}>
          <span
            className={cx(
              "tabular flex shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--accent),#c026d3)] font-black text-white shadow-[0_0_24px_-4px_var(--accent)]",
              big ? "size-10 text-lg sm:size-14 sm:text-2xl" : "size-8 text-sm"
            )}
          >
            {i + 1}
          </span>
          <span className={cx("min-w-0 font-bold tracking-tight text-white", big ? "truncate text-2xl sm:text-5xl" : "line-clamp-2 break-words text-lg leading-snug")}>{items[i]}</span>
        </div>
        <span className={cx("tabular shrink-0 font-semibold text-slate-400", big ? "text-base sm:text-2xl" : "text-xs")}>
          {i + 1}/{items.length}
        </span>
      </div>
      <div className={cx("flex gap-1", big ? "mt-3 sm:mt-4" : "mt-2")}>
        {items.map((_, k) => (
          <span
            key={k}
            className={cx(
              "flex-1 rounded-full transition-colors duration-500",
              big ? "h-1 sm:h-1.5" : "h-1",
              k === i ? "bg-[var(--accent)] shadow-[0_0_10px_var(--accent)]" : k < i ? "bg-white/40" : "bg-white/10"
            )}
          />
        ))}
      </div>
    </div>
  );
}

export function usePager(count: number, per: number, ms: number, running = true) {
  const pages = Math.max(1, Math.ceil(count / per));
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (pages < 2 || !running) return;
    const t = setInterval(() => setPage((p) => (p + 1) % pages), ms);
    return () => clearInterval(t);
  }, [pages, ms, running]);
  return { page: running ? page % pages : 0, pages };
}

export function PageDots({ page, pages }: { page: number; pages: number }) {
  if (pages < 2) return null;
  return (
    <span className="tabular shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[0.7em] font-semibold text-slate-300">
      {page + 1}/{pages}
    </span>
  );
}

/** Fixed roster in columns for the TV "on stage" card; pages rotate only while `running`. */
export function NamesGrid({ items, per = 12, ms = 4000, running = true, className }: { items: string[]; per?: number; ms?: number; running?: boolean; className?: string }) {
  const { page, pages } = usePager(items.length, per, ms, running);
  const slice = items.slice(page * per, page * per + per);
  const pad = pages > 1 ? per - slice.length : 0;
  return (
    <div className={className}>
      <ol key={page} className={cx("grid grid-cols-2 gap-x-6 gap-y-1 lg:grid-cols-3", running && pages > 1 && "[animation:enter_.5s_ease_both]")}>
        {slice.map((p, i) => (
          <li key={p + i} className="flex min-w-0 items-baseline gap-2">
            <span className="tabular shrink-0 text-[0.7em] font-bold text-violet-300">{page * per + i + 1}.</span>
            <span className="min-w-0 truncate">{p}</span>
          </li>
        ))}
        {Array.from({ length: pad }, (_, i) => <li key={`pad${i}`} aria-hidden>&nbsp;</li>)}
      </ol>
      {pages > 1 && (
        <div className="mt-2 flex items-center gap-2 text-[0.8em] text-slate-400">
          {running ? <PageDots page={page} pages={pages} /> : <span>+{items.length - per} ·</span>} {items.length} sportivi
        </div>
      )}
    </div>
  );
}

export function MembersLink({ entry, prominent }: { entry: Entry; prominent?: boolean }) {
  const [open, setOpen] = useState(false);
  const list = members(entry);
  if (!list.length) return null;
  const many = list.length > 3;
  const modal = many && (
    <Modal sheet dismissable open={open} onClose={() => setOpen(false)} title={<span className="flex items-center gap-2"><span className="tabular rounded-lg bg-violet-500/15 px-2 py-0.5 text-base font-black text-violet-300">#{entry.start_number ?? "—"}</span><span className="min-w-0 break-words">{entry.entry_name}</span></span>}>
      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-1 font-semibold text-violet-300 ring-1 ring-inset ring-violet-400/30"><FormatIcon format={entry.format} count={list.length} className="size-3.5" />{list.length} sportivi</span>
        {entry.club_name && <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-slate-300">{entry.club_name}</span>}
        {entry.coach_name && <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-slate-300">Antrenor: {entry.coach_name}</span>}
      </div>
      <ol className="grid gap-1.5 sm:grid-cols-2">
        {list.map((p, i) => (
          <li key={i} className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-3 py-2 ring-1 ring-inset ring-white/[0.06]">
            <span className="tabular flex size-7 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--accent),#c026d3)] text-xs font-bold text-white">{i + 1}</span>
            <span className="min-w-0 break-words text-[15px] font-semibold text-white">{p}</span>
          </li>
        ))}
      </ol>
    </Modal>
  );
  if (!prominent) {
    if (!many) return <div className="text-xs text-slate-300">{membersShort(entry)}</div>;
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} className="block text-left text-xs text-slate-300 underline decoration-dotted underline-offset-2 hover:text-white">
          {membersShort(entry)} sportivi
        </button>
        {modal}
      </>
    );
  }
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <FormatIcon format={entry.format} count={list.length} className="size-4 shrink-0 text-violet-400" />
      {many ? (
        <>
          <div className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-snug text-slate-100">{membersShort(entry, 2)}</div>
          <button type="button" onClick={() => setOpen(true)} className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-violet-500/15 px-2 py-0.5 text-xs font-semibold text-violet-300 ring-1 ring-inset ring-violet-400/30 hover:bg-violet-500/25">
            {list.length} sportivi <ChevronRight className="size-3" />
          </button>
        </>
      ) : (
        <div className="min-w-0 text-[15px] font-semibold leading-snug text-slate-100">{list.join(", ")}</div>
      )}
      {modal}
    </div>
  );
}
