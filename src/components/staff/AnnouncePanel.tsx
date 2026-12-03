"use client";

import { Megaphone, Send, Square } from "lucide-react";
import { useState } from "react";
import { TONES, TONE_LABEL, parseAnnouncement, type Tone } from "@/lib/announce";
import type { CompetitionBundle } from "@/lib/types";
import { AnnouncementBanner, TONE_STYLE } from "../public/Announcements";
import { Button, Card, Textarea, cx } from "../ui";

type Run = (action: string, body?: Record<string, unknown>) => Promise<unknown>;

const PRESETS: { text: string; tone: Tone }[] = [
  { text: "Mulțumim că sunteți alături de noi! Aplauze pentru toți sportivii!", tone: "fun" },
  { text: "Felicitări tuturor sportivilor pentru curaj și emoție!", tone: "fun" },
  { text: "Pauză de 15 minute. Revenim în curând!", tone: "break" },
  { text: "Urmează festivitatea de premiere. Vă rugăm să rămâneți în sală.", tone: "info" },
  { text: "Antrenorii sunt rugați să se prezinte la masa tehnică.", tone: "info" },
  { text: "Vă rugăm să nu folosiți blitzul în timpul evoluțiilor.", tone: "important" },
];

export function AnnouncePanel({ bundle, run }: { bundle: CompetitionBundle; run: Run }) {
  const [text, setText] = useState("");
  const [tone, setTone] = useState<Tone>("fun");
  const [sending, setSending] = useState(false);
  const active = bundle.announcements.map(parseAnnouncement).reverse();
  const send = async () => {
    if (!text.trim()) return;
    setSending(true);
    try {
      await run("announce", { text: text.trim(), tone });
      setText("");
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <Card title={<span className="flex items-center gap-2"><Megaphone className="size-5 text-fuchsia-300" /> Anunț nou pentru public</span>}>
        <p className="mb-3 text-sm text-slate-400">Apare imediat pe telefoanele publicului și pe ecranul TV, până îl oprești.</p>
        <div className="mb-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">Mesaje rapide</div>
        <div className="mb-4 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.text} type="button" onClick={() => { setText(p.text); setTone(p.tone); }} className="rounded-xl bg-white/[0.05] px-3 py-2 text-left text-[13px] text-slate-200 ring-1 ring-inset ring-white/10 transition hover:bg-white/10">
              <span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: TONE_STYLE[p.tone].grad }} />{p.text}
            </button>
          ))}
        </div>
        <Textarea value={text} maxLength={160} rows={3} onChange={(e) => setText(e.target.value)} placeholder="Scrie un mesaj scurt…" />
        <div className="mt-1 text-right text-xs text-slate-500">{text.length}/160</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {TONES.map((t) => {
            const S = TONE_STYLE[t];
            return (
              <button key={t} type="button" aria-pressed={tone === t} onClick={() => setTone(t)} style={tone === t ? { background: S.grad } : undefined} className={cx("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset transition", tone === t ? "on-solid text-white ring-white/30" : "bg-white/[0.05] text-slate-300 ring-white/10 hover:bg-white/10")}>
                <S.Icon className="size-3.5" /> {TONE_LABEL[t]}
              </button>
            );
          })}
        </div>
        {text.trim() && (
          <div className="mt-4">
            <div className="mb-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">Previzualizare</div>
            <AnnouncementBanner a={{ text: text.trim(), tone }} />
          </div>
        )}
        <Button className="mt-4 w-full sm:w-auto" onClick={send} disabled={!text.trim() || sending}>
          <Send className="size-4" /> Trimite către public
        </Button>
      </Card>
      <Card title={`Active acum${active.length ? ` (${active.length})` : ""}`}>
        {active.length === 0 ? (
          <p className="text-sm text-slate-500">Niciun anunț activ. Publicul nu vede niciun banner.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {active.map((a) => (
              <li key={a.id} className="flex flex-col gap-2">
                <AnnouncementBanner a={a} />
                <Button size="sm" variant="secondary" className="self-end" onClick={() => run("endAnnouncement", { alertId: a.id })}>
                  <Square className="size-3.5" /> Oprește
                </Button>
              </li>
            ))}
          </ul>
        )}
        {active.length > 3 && <p className="mt-3 text-xs text-slate-500">Publicul vede doar ultimele 3 anunțuri.</p>}
      </Card>
    </div>
  );
}
