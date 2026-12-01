"use client";

import { BookOpen } from "lucide-react";
import { useState } from "react";
import { Button, Modal } from "../ui";
import { AdminGuide, DeskGuide, JudgeGuide, TieBreakGuide } from "./GuideContent";

const PARTS = {
  juriu: { label: "Juriu", Body: JudgeGuide },
  departajare: { label: "Departajare", Body: TieBreakGuide },
  masa: { label: "Masa tehnică", Body: DeskGuide },
  admin: { label: "Administrare", Body: AdminGuide },
};
type Part = keyof typeof PARTS;

export function GuideButton({ parts, title = "Ghid de utilizare" }: { parts: Part[]; title?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} title={title} aria-label={title}>
        <BookOpen className="size-4" /> <span className="hidden sm:inline">Ghid</span>
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} wide dismissable>
        <div className="flex flex-col gap-4">
          {parts.length > 1 && (
            <nav className="flex flex-wrap gap-2">
              {parts.map((p) => (
                <a key={p} href={`#${p}`} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-sm text-slate-200 transition hover:bg-white/[0.1]">
                  {PARTS[p].label}
                </a>
              ))}
            </nav>
          )}
          {parts.map((p) => {
            const { Body } = PARTS[p];
            return <Body key={p} />;
          })}
        </div>
      </Modal>
    </>
  );
}
