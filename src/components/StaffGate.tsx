"use client";

import { KeyRound, LogOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { staffApi, staffCode } from "@/lib/client/api";
import { Button, Field, Input, Notice, Spinner, ThemeToggle } from "./ui";

export interface StaffInfo {
  role: "super" | "organizer";
  competitionId: string | null;
}

export function StaffGate({ title, children }: { title: string; children: (staff: StaffInfo, logout: () => void) => ReactNode }) {
  const [staff, setStaff] = useState<StaffInfo | null>(null);
  const [checking, setChecking] = useState(true);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = staffCode.get();
    (saved ? staffApi<StaffInfo>("whoami", {}, saved).then(setStaff) : Promise.resolve())
      .catch(() => staffCode.clear())
      .finally(() => setChecking(false));
  }, []);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const info = await staffApi<StaffInfo>("whoami", {}, code.trim());
      staffCode.set(code.trim());
      setStaff(info);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    staffCode.clear();
    setStaff(null);
    setCode("");
  };

  if (checking) return <Spinner />;
  if (staff) return <>{children(staff, logout)}</>;

  return (
    <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 px-4 py-10">
      <ThemeToggle className="fixed right-3 top-3 z-50" />
      <div className="spotlight relative isolate">
        <div className="glass enter p-6 sm:p-7">
          <div className="mb-6 flex flex-col items-center gap-3 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_30%_25%,rgb(167_139_250/0.55),rgb(124_58_237/0.12)_70%)] ring-1 ring-white/15 shadow-[0_0_40px_-8px_#7c3aed]">
              <KeyRound className="size-7 text-white" />
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">{title}</h1>
              <p className="text-sm text-slate-400">Acces securizat pentru staff</p>
            </div>
          </div>
          <form onSubmit={login} className="flex flex-col gap-4">
            <Field label="Cod de acces" hint="ADMIN_SECRET (Super Admin) sau codul de organizator al competiției.">
              <Input type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} autoFocus className="h-12 text-center font-mono tracking-widest" />
            </Field>
            {error && <Notice kind="error">{error}</Notice>}
            <Button type="submit" size="lg" loading={busy} disabled={!code.trim()}>
              <KeyRound className="size-4" /> Intră
            </Button>
          </form>
        </div>
      </div>
      <Link href="/" className="text-center text-sm text-slate-500 transition hover:text-slate-200">
        ← Înapoi la ScoreStage
      </Link>
    </main>
  );
}

export function LogoutButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} title="Ieșire" aria-label="Ieșire">
      <LogOut className="size-4" /> Ieșire
    </Button>
  );
}
