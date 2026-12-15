"use client";

import { Lock, LockOpen, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, judgeApi, judgeSession } from "@/lib/client/api";
import { Button, Input, Notice } from "../ui";

const LOCK_KEY = "ss_judge_lock";
export const IDLE_LOCK_MS = 10 * 60_000;

export const judgeLock = {
  get: () => typeof window !== "undefined" && localStorage.getItem(LOCK_KEY) === "1",
  set: (v: boolean) => (v ? localStorage.setItem(LOCK_KEY, "1") : localStorage.removeItem(LOCK_KEY)),
};

export async function pinHash(token: string, pin: string) {
  if (!globalThis.crypto?.subtle) return undefined;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${token}:${pin}`));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function LockScreen({
  competition,
  seatNumber,
  judgeName,
  onUnlock,
  onLeave,
}: {
  competition: string;
  seatNumber: number;
  judgeName: string | null;
  onUnlock: () => void;
  onLeave: () => void;
}) {
  const [pin, setPin] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const now = useClock();

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = pin.trim();
    if (!p) return;
    setBusy(true);
    setError("");
    try {
      await judgeApi("unlock", { pin: p });
      onUnlock();
    } catch (err) {
      const s = judgeSession.get();
      if ((err as ApiError).status === 0 && s?.pinHash) {
        if ((await pinHash(s.token, p)) === s.pinHash) return onUnlock();
        setError("PIN greșit.");
      } else setError((err as Error).message);
      setPin("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Loc blocat" className="no-overscroll fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-ink/80 p-4 backdrop-blur-2xl">
      <div className="pointer-events-none absolute left-1/2 top-1/3 size-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)] opacity-20 blur-[120px]" />
      <form onSubmit={unlock} className="glass enter relative flex w-full max-w-sm flex-col items-center gap-5 p-7 text-center">
        <div className="font-mono text-5xl font-bold tabular-nums tracking-tight">
          {now.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })}
        </div>
        <span className="flex size-16 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_30%_25%,color-mix(in_srgb,var(--accent)_60%,transparent),transparent_75%)] ring-1 ring-white/15 shadow-[0_0_50px_-8px_var(--accent)]">
          <Lock className="size-8 text-white" />
        </span>
        <div>
          <h1 className="text-xl font-bold tracking-tight">Loc {seatNumber} · blocat</h1>
          <p className="mt-1 text-sm text-slate-400">
            {judgeName ? `${judgeName} · ` : ""}
            {competition}
          </p>
        </div>
        <p className="text-sm text-slate-400">Notele trimise sunt salvate. Introdu PIN-ul locului pentru a continua.</p>
        <Input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          type="password"
          autoComplete="off"
          autoFocus
          aria-label="PIN loc"
          placeholder="••••••"
          className="h-14 text-center font-mono text-2xl tracking-[0.5em]"
        />
        {error && <Notice kind="error">{error}</Notice>}
        <Button type="submit" size="lg" loading={busy} disabled={!pin.trim()} className="w-full">
          <LockOpen className="size-4" /> Deblochează
        </Button>
        <p className="text-xs text-slate-500">Ai uitat PIN-ul? Cere-l la masa tehnică.</p>
        {leaving ? (
          <div className="flex w-full flex-col gap-3 rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/10">
            <p className="text-sm text-slate-300">
              Ieși de pe Locul {seatNumber}? Notele și semnătura rămân salvate. Pentru a reveni pe acest loc e nevoie de PIN.
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="flex-1" onClick={() => setLeaving(false)}>
                Anulează
              </Button>
              <Button type="button" variant="danger" className="flex-1" onClick={onLeave}>
                <LogOut className="size-4" /> Ieși
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setLeaving(true)} className="text-sm font-medium text-slate-300 underline underline-offset-4 transition hover:text-white">
            Nu ești tu? Ieși de pe acest loc
          </button>
        )}
      </form>
    </div>
  );
}
