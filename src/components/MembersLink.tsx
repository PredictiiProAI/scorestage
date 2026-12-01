"use client";

import { useState } from "react";
import { clubCoach, members, membersShort } from "@/lib/labels";
import type { Entry } from "@/lib/types";
import { Modal } from "./ui";

export function MembersLink({ entry }: { entry: Entry }) {
  const [open, setOpen] = useState(false);
  const list = members(entry);
  if (!list.length) return null;
  if (list.length <= 3) return <div className="text-xs text-slate-300">{membersShort(entry)}</div>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="block text-left text-xs text-slate-300 underline decoration-dotted underline-offset-2 hover:text-white">
        {membersShort(entry)} sportivi
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`#${entry.start_number ?? "—"} ${entry.entry_name}`}>
        {clubCoach(entry) && <p className="mb-2 text-sm text-slate-400">{clubCoach(entry)}</p>}
        <p className="mb-2 text-sm font-medium text-slate-300">{list.length} sportivi</p>
        <ol className="max-h-[60vh] overflow-y-auto rounded-xl border border-white/10">
          {list.map((p, i) => (
            <li key={i} className="flex gap-3 border-t border-white/[0.07] px-3 py-2 text-sm first:border-0">
              <span className="tabular w-6 shrink-0 text-right text-slate-500">{i + 1}.</span>
              <span>{p}</span>
            </li>
          ))}
        </ol>
      </Modal>
    </>
  );
}
