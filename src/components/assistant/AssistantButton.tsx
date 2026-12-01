"use client";

import { Bot, Send, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { judgeSession, staffCode } from "@/lib/client/api";
import { Button, cx } from "../ui";

type Msg = { role: "user" | "model"; text: string };

const SUGGESTIONS = {
  staff: ["Nu pot trece la următorul participant", "Un jurat nu apare / nu poate intra", "Cum departajăm o egalitate?", "De ce nu are câștigător un premiu special?"],
  judge: ["Nu pot trimite nota", "Cum corectez o notă greșită?", "Cum se departajează la punctaje egale?", "Ce înseamnă fiecare criteriu?"],
};

function rich(text: string): ReactNode {
  return text.split("\n").map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {line.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (p.startsWith("**") && p.endsWith("**") ? <b key={j} className="text-white">{p.slice(2, -2)}</b> : p.replace(/^\s*[*-] /, "• ")))}
    </Fragment>
  ));
}

export function AssistantButton({ mode, competitionId }: { mode: "staff" | "judge"; competitionId?: string | null }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [msgs, open]);

  useEffect(() => {
    if (!open) return;
    const key = Math.random().toString(36).slice(2);
    history.pushState({ ...history.state, ssModal: key }, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const small = window.matchMedia("(max-width: 639px)").matches;
    const overflow = document.body.style.overflow;
    if (small) document.body.style.overflow = "hidden";
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      if (!popped && history.state?.ssModal === key) history.back();
    };
  }, [open]);

  const ask = async (q: string) => {
    const text = q.trim();
    if (!text || busy) return;
    const history: Msg[] = [...msgs, { role: "user", text }];
    setMsgs([...history, { role: "model", text: "" }]);
    setInput("");
    setBusy(true);
    const put = (t: string) => setMsgs((m) => [...m.slice(0, -1), { role: "model", text: t }]);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (mode === "judge") headers["x-ss-device"] = judgeSession.get()?.token ?? "";
      else headers["x-ss-code"] = staffCode.get();
      const res = await fetch("/api/assistant", { method: "POST", headers, body: JSON.stringify({ competitionId, messages: history }) });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error ?? `Eroare ${res.status}`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        put(acc);
      }
      if (!acc.trim()) put("Nu am primit răspuns. Încearcă din nou.");
    } catch (e) {
      put(e instanceof TypeError ? "Fără conexiune la internet." : `⚠ ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} title="Asistent AI" aria-label="Asistent AI">
        <Bot className="size-4" /> <span className="hidden sm:inline">Asistent</span>
      </Button>
      {open && createPortal(
        <div style={{ background: "var(--color-panel)" }} className="glass fixed inset-0 z-[60] flex h-[100dvh] w-full flex-col rounded-none border-white/15 bg-panel/95 shadow-[0_30px_100px_-20px_var(--accent)] sm:inset-auto sm:bottom-3 sm:right-3 sm:h-[min(640px,85dvh)] sm:w-[440px] sm:rounded-2xl" role="dialog" aria-label="Asistent AI">
          <div className="flex shrink-0 items-center gap-2 border-b border-white/10 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <Bot className="size-5 text-[var(--accent)]" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white">Asistent AI</div>
              <div className="truncate text-xs text-slate-400">Știe ghidul, regulamentul, participanții și setările</div>
            </div>
            {msgs.length > 0 && <button onClick={() => setMsgs([])} className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-white/10 hover:text-white">Nou</button>}
            <button onClick={() => setOpen(false)} className="flex items-center gap-1 rounded-lg p-1 text-sm text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Închide"><X className="size-5" /> <span className="sm:hidden">Închide</span></button>
          </div>
          <div ref={list} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 text-sm">
            {msgs.length === 0 && (
              <div className="space-y-2">
                <p className="text-slate-400">Spune-mi unde te-ai blocat. Exemple:</p>
                {SUGGESTIONS[mode].map((s) => (
                  <button key={s} onClick={() => ask(s)} className="block w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-slate-200 transition hover:bg-white/[0.09]">{s}</button>
                ))}
              </div>
            )}
            {msgs.map((m, i) => (
              <div key={i} className={cx("max-w-[90%] rounded-2xl px-3 py-2 leading-relaxed", m.role === "user" ? "ml-auto bg-[var(--accent)]/25 text-white" : "bg-white/[0.06] text-slate-200")}>
                {m.text ? rich(m.text) : <span className="animate-pulse text-slate-400">Se gândește…</span>}
              </div>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex shrink-0 gap-2 border-t border-white/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <input value={input} enterKeyHint="send" onChange={(e) => setInput(e.target.value)} placeholder="Scrie întrebarea…" className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.05] px-3 text-sm text-white outline-none focus:border-[var(--accent)]" />
            <Button type="submit" loading={busy} disabled={!input.trim()} aria-label="Trimite"><Send className="size-4" /></Button>
          </form>
        </div>,
        document.body,
      )}
    </>
  );
}
