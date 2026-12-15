"use client";

import { Lock, LogIn, LogOut, ShieldCheck, Wifi, WifiOff } from "lucide-react";
import { JuryIcon } from "../DanceIcons";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError, judgeApi, judgeSession, type JudgeSession } from "@/lib/client/api";
import { later, useLiveRefresh, useOnline } from "@/lib/client/live";
import type { Competition, Criterion, Entry, JudgeSeat } from "@/lib/types";
import { AssistantButton } from "../assistant/AssistantButton";
import { GuideButton } from "../guide/GuideButton";
import { SignaturePad } from "../SignaturePad";
import { Button, Card, Field, Input, LiveDot, Notice, Select, Spinner, ThemeToggle, confirmDialog } from "../ui";
import { IDLE_LOCK_MS, LockScreen, judgeLock, pinHash } from "./LockScreen";
import { ScoringScreen } from "./ScoringScreen";

export interface MyScore {
  id: string;
  entry_id: string;
  criteria_scores: Record<string, number>;
  penalties: number;
  total_score: number;
  notes: string | null;
  unlocked_for_edit: boolean;
  submitted_at: string;
}

export interface JudgeState {
  competition: Competition;
  criteria: Criterion[];
  seat: JudgeSeat;
  activeEntry: Entry | null;
  upcoming: Entry[];
  myScores: MyScore[];
  version?: string;
  collab?: boolean;
  tieBreaks: { id: string; category_key: string; special_award_id: string | null; candidates: Entry[]; myVote: string | null }[];
}

export function JudgeApp() {
  const params = useSearchParams();
  const [session, setSession] = useState<JudgeSession | null | undefined>(undefined);
  const [state, setState] = useState<JudgeState | null>(null);
  const [error, setError] = useState("");
  const [locked, setLockedState] = useState(false);
  const online = useOnline();

  const setLocked = useCallback((v: boolean) => {
    judgeLock.set(v);
    setLockedState(v);
  }, []);

  useEffect(
    () =>
      later(() => {
        setSession(judgeSession.get());
        setLockedState(judgeLock.get());
      }),
    [],
  );

  const scoring = !!state && !!state.seat.judge_name && state.seat.status === "approved";
  useEffect(() => {
    if (!scoring || locked) return;
    let t = setTimeout(() => setLocked(true), IDLE_LOCK_MS);
    const reset = () => {
      clearTimeout(t);
      t = setTimeout(() => setLocked(true), IDLE_LOCK_MS);
    };
    const events = ["pointerdown", "keydown", "touchstart", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    return () => {
      clearTimeout(t);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [scoring, locked, setLocked]);

  const load = useCallback(async () => {
    if (!judgeSession.get()) return;
    try {
      const s = await judgeApi<JudgeState>("state");
      setState(s);
      setError("");
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) {
        judgeSession.clear();
        setLocked(false);
        setSession(null);
        setState(null);
        setError(err.message);
      } else if (err.status !== 0) setError(err.message);
    }
  }, [setLocked]);

  useEffect(() => (session ? later(load) : undefined), [session, load]);

  const realtime = useLiveRefresh(session?.competitionId, load, {
    tables: ["competitions", "judge_seats", "entries", "scores", "tie_breaks"],
    pollMs: 10000,
  });

  useEffect(() => {
    if (!session) return;
    const t = setInterval(() => judgeApi("heartbeat").catch(() => {}), 30000);
    return () => clearInterval(t);
  }, [session]);

  const leave = () => {
    judgeSession.clear();
    setLocked(false);
    setSession(null);
    setState(null);
  };

  const logout = async () => {
    if (!(await confirmDialog("Revii oricând, de pe orice dispozitiv, cu linkul și PIN-ul locului.", { title: "Ieși de pe acest loc?", confirmLabel: "Ieși", danger: true }))) return;
    leave();
  };

  if (session === undefined) return <Spinner />;
  if (!session)
    return (
      <JoinScreen
        initialCode={params.get("code") ?? params.get("c") ?? ""}
        initialSeat={params.get("seat") ?? ""}
        notice={error}
        onJoined={(s) => {
          judgeSession.set(s);
          setError("");
          setSession(s);
        }}
      />
    );
  if (!state) return <Spinner label={error || "Se încarcă datele juriului…"} />;

  const header = (
    <header className="sticky top-0 z-40 flex items-center gap-1.5 border-b border-white/[0.07] bg-ink/70 px-3 py-2 sm:gap-3 backdrop-blur-xl sm:px-5">
      <span className="size-2.5 shrink-0 rounded-full bg-[var(--accent)] shadow-[0_0_12px_var(--accent)]" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold">{state.competition.name}</div>
        <div className="truncate text-xs text-slate-400">
          Loc {state.seat.seat_number}
          {state.seat.judge_name ? ` · ${state.seat.judge_name}` : ""}
        </div>
      </div>
      <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${online ? (realtime ? "bg-emerald-500/10 text-emerald-300 ring-emerald-400/30" : "bg-amber-500/10 text-amber-300 ring-amber-400/30") : "bg-rose-500/15 text-rose-300 ring-rose-400/40"}`}>
        {online ? (realtime ? <LiveDot /> : <Wifi className="size-3.5" />) : <WifiOff className="size-3.5" />}
        {online ? (realtime ? "Live" : "Conectat") : "Offline"}
      </span>
      <AssistantButton mode="judge" />
      <GuideButton parts={["juriu", "departajare"]} title="Ghidul juriului" />
      <ThemeToggle />
      <Button variant="secondary" size="sm" onClick={() => setLocked(true)} aria-label="Blochează" title="Blochează ecranul în pauză">
        <Lock className="size-4" />
        <span className="hidden sm:inline">Blochează</span>
      </Button>
      <Button variant="ghost" size="sm" onClick={logout} aria-label="Ieșire">
        <LogOut className="size-4" />
      </Button>
    </header>
  );

  const style = { ["--accent" as string]: state.competition.accent_color };
  const lockScreen = locked && (
    <LockScreen
      competition={state.competition.name}
      seatNumber={state.seat.seat_number}
      judgeName={state.seat.judge_name}
      onUnlock={() => setLocked(false)}
      onLeave={leave}
    />
  );

  if (!state.seat.judge_name || state.seat.status === "available") {
    return (
      <div className="no-overscroll flex min-h-dvh flex-col" style={style}>
        {header}
        <CheckIn seat={state.seat} onDone={load} />
        {lockScreen}
      </div>
    );
  }
  if (state.seat.status === "pending") {
    return (
      <div className="no-overscroll flex min-h-dvh flex-col" style={style}>
        {header}
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="spotlight relative isolate">
            <span className="flex size-24 items-center justify-center rounded-3xl bg-[radial-gradient(circle_at_30%_25%,color-mix(in_srgb,var(--accent)_60%,transparent),transparent_75%)] ring-1 ring-white/15 shadow-[0_0_60px_-10px_var(--accent)]">
              <ShieldCheck className="size-12 animate-pulse text-white" />
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Așteaptă aprobarea mesei tehnice</h1>
          <p className="text-sm text-slate-400">Check-in trimis ca „{state.seat.judge_name}”. Ecranul se actualizează automat.</p>
          <Button variant="secondary" onClick={load}>Verifică din nou</Button>
        </main>
        {lockScreen}
      </div>
    );
  }

  return (
    <div className="no-overscroll flex min-h-dvh flex-col" style={style}>
      {header}
      <ScoringScreen state={state} reload={load} online={online} />
      {lockScreen}
    </div>
  );
}

function JoinScreen({
  initialCode,
  initialSeat,
  notice,
  onJoined,
}: {
  initialCode: string;
  initialSeat: string;
  notice: string;
  onJoined: (s: JudgeSession) => void;
}) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [comp, setComp] = useState<{ competition: Competition; seats: { seat_number: number; status: string }[] } | null>(null);
  const [seat, setSeat] = useState(initialSeat);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(notice);
  const [busy, setBusy] = useState(false);

  const lookup = useCallback(async (c: string) => {
    if (!c.trim()) return;
    setBusy(true);
    setError("");
    try {
      setComp(await judgeApi("lookup", { joinCode: c.trim() }));
    } catch (e) {
      setError((e as Error).message);
      setComp(null);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => (initialCode ? later(() => lookup(initialCode)) : undefined), [initialCode, lookup]);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await judgeApi<{ token: string; competitionId: string }>("join", {
        joinCode: code.trim(),
        seatNumber: Number(seat),
        pin: pin.trim(),
      });
      const hash = await pinHash(r.token, pin.trim()).catch(() => undefined);
      onJoined({ token: r.token, competitionId: r.competitionId, joinCode: code.trim(), seatNumber: Number(seat), pinHash: hash });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="no-overscroll mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 px-4 py-10">
      <ThemeToggle className="fixed right-3 top-3 z-50" />
      <div className="spotlight relative isolate">
      <div className="glass enter p-6 sm:p-7">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_30%_25%,rgb(167_139_250/0.6),rgb(124_58_237/0.12)_70%)] ring-1 ring-white/15 shadow-[0_0_50px_-8px_#7c3aed]">
            <JuryIcon className="size-12" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Intrare juriu</h1>
            <p className="text-sm text-slate-400">Scanează codul QR sau introdu codul competiției</p>
          </div>
        </div>
        {!comp ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookup(code);
            }}
            className="flex flex-col gap-3"
          >
            <Field label="Codul competiției" hint="Primit de la organizator sau scanat din codul QR.">
              <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" autoFocus className="h-14 text-center font-mono text-2xl font-bold uppercase tracking-[0.35em]" placeholder="••••••" />
            </Field>
            {error && <Notice kind="error">{error}</Notice>}
            <Button type="submit" size="lg" loading={busy} disabled={!code.trim()}>Continuă</Button>
          </form>
        ) : (
          <form onSubmit={join} className="flex flex-col gap-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.05] p-3 text-sm">
              <div className="font-semibold">{comp.competition.name}</div>
              <button type="button" className="text-xs text-slate-400 underline" onClick={() => setComp(null)}>
                Schimbă codul
              </button>
            </div>
            <Field label="Locul de jurat">
              <Select value={seat} onChange={(e) => setSeat(e.target.value)} required>
                <option value="">Alege locul…</option>
                {comp.seats.map((s) => (
                  <option key={s.seat_number} value={s.seat_number}>
                    Loc {s.seat_number}
                    {s.status !== "available" ? " (ocupat)" : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="PIN loc">
              <Input value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric" autoComplete="one-time-code" className="h-14 text-center font-mono text-2xl tracking-[0.5em]" />
            </Field>
            {error && <Notice kind="error">{error}</Notice>}
            <Button type="submit" size="lg" loading={busy} disabled={!seat || !pin.trim()}>
              <LogIn className="size-4" /> Intră pe loc
            </Button>
          </form>
        )}
      </div>
      </div>
      <Link href="/" className="text-center text-sm text-slate-500 transition hover:text-slate-200">← ScoreStage</Link>
    </main>
  );
}

function CheckIn({ seat, onDone }: { seat: JudgeSeat; onDone: () => void }) {
  const [name, setName] = useState(seat.judge_name ?? "");
  const [title, setTitle] = useState(seat.judge_title ?? "");
  const [sig, setSig] = useState("");
  const [redraw, setRedraw] = useState(!seat.signature_svg);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await judgeApi("checkin", { judgeName: name, judgeTitle: title, signatureSvg: sig });
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-4 p-4">
      <Card title="Check-in jurat">
        <form onSubmit={submit} className="flex flex-col gap-3">
          {seat.judge_name && <Notice kind="info">Datele tale au rămas salvate. Verifică-le și apasă „Trimite check-in”.</Notice>}
          <Field label="Nume complet" hint="Scrie-l corect: așa apare pe diplome și pe fișele tehnice.">
            <Input value={name} onChange={(e) => setName(e.target.value)} required minLength={3} autoComplete="name" />
          </Field>
          <Field label="Titlu / rol" hint="Ex.: Arbitru internațional, Președinte juriu">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <div className="flex flex-col gap-1.5 text-sm">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">Semnătură</span>
            {redraw || !seat.signature_svg ? (
              <SignaturePad onChange={setSig} name={name} />
            ) : (
              <div className="flex items-center gap-3 rounded-xl p-2 ring-1 ring-slate-300" style={{ background: "#fff" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(seat.signature_svg)}`} alt="Semnătura salvată" className="h-20 min-w-0 flex-1 object-contain" />
                <Button type="button" size="sm" variant="secondary" onClick={() => setRedraw(true)}>Semnează din nou</Button>
              </div>
            )}
          </div>
          {error && <Notice kind="error">{error}</Notice>}
          <Button type="submit" size="lg" loading={busy} disabled={name.trim().length < 3}>Trimite check-in</Button>
        </form>
      </Card>
    </main>
  );
}
