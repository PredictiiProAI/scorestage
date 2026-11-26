"use client";

import { KeyRound, LogOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { staffApi, staffCode } from "@/lib/client/api";
import { Button, Card, Field, Input, Notice, Spinner } from "./ui";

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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-4">
      <Card title={title}>
        <form onSubmit={login} className="flex flex-col gap-3">
          <Field label="Cod de acces" hint="ADMIN_SECRET (Super Admin) sau codul de organizator al competiției.">
            <Input type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
          </Field>
          {error && <Notice kind="error">{error}</Notice>}
          <Button type="submit" loading={busy} disabled={!code.trim()}>
            <KeyRound className="size-4" /> Intră
          </Button>
        </form>
      </Card>
      <Link href="/" className="text-center text-sm text-slate-500 hover:text-slate-300">
        ← Înapoi la ScoreStage
      </Link>
    </main>
  );
}

export function LogoutButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick}>
      <LogOut className="size-4" /> Ieșire
    </Button>
  );
}
