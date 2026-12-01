"use client";

import { ChevronRight, UserRound, Users } from "lucide-react";
import { useState } from "react";
import { members, membersShort } from "@/lib/labels";
import type { Entry } from "@/lib/types";
import { Modal, cx } from "./ui";

export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const text = items.map((p, i) => `${i + 1}. ${p}`).join("   •   ");
  return (
    <div className={cx("marquee", className)} aria-label={items.join(", ")}>
      <div className="marquee-track" style={{ ["--dur" as string]: `${Math.max(10, Math.round(text.length / 5))}s` }}>
        <span>{text}</span>
        <span aria-hidden>{text}</span>
      </div>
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
        <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-1 font-semibold text-violet-300 ring-1 ring-inset ring-violet-400/30"><Users className="size-3.5" />{list.length} sportivi</span>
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
  const Icon = list.length > 1 ? Users : UserRound;
  return (
    <div className="mt-1.5 flex items-center gap-2">
      <Icon className="size-4 shrink-0 text-violet-400" />
      {many ? (
        <>
          <Marquee items={list} className="min-w-0 flex-1 text-[15px] font-semibold leading-snug text-slate-100" />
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
