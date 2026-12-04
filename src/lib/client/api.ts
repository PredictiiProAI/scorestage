"use client";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function post<T>(url: string, body: unknown, headers: Record<string, string>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "Fără conexiune la server.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `Eroare ${res.status}`);
  return data as T;
}

const STAFF_KEY = "ss_staff_code";

export const staffCode = {
  get: () => (typeof window === "undefined" ? "" : localStorage.getItem(STAFF_KEY) ?? ""),
  set: (c: string) => localStorage.setItem(STAFF_KEY, c),
  clear: () => localStorage.removeItem(STAFF_KEY),
};

export function staffApi<T = Record<string, unknown>>(action: string, body: Record<string, unknown> = {}, code?: string) {
  return post<T>("/api/staff", { action, ...body }, { "x-ss-code": code ?? staffCode.get() });
}

const JUDGE_KEY = "ss_judge";

export interface JudgeSession {
  token: string;
  competitionId: string;
  joinCode: string;
  seatNumber: number;
  pinHash?: string;
}

export const judgeSession = {
  get(): JudgeSession | null {
    if (typeof window === "undefined") return null;
    try {
      return JSON.parse(localStorage.getItem(JUDGE_KEY) ?? "null");
    } catch {
      return null;
    }
  },
  set: (s: JudgeSession) => localStorage.setItem(JUDGE_KEY, JSON.stringify(s)),
  clear: () => localStorage.removeItem(JUDGE_KEY),
};

export function judgeApi<T = Record<string, unknown>>(action: string, body: Record<string, unknown> = {}) {
  const s = judgeSession.get();
  return post<T>("/api/judge", { action, ...body }, s ? { "x-ss-device": s.token } : {});
}

export async function publicGet<T>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    throw new ApiError(0, "Fără conexiune la server.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? `Eroare ${res.status}`);
  return data as T;
}
