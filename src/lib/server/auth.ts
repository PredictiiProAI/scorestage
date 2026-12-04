import "server-only";
import { timingSafeEqual } from "node:crypto";
import { db, HttpError } from "./db";
import type { JudgeSeat } from "../types";

export interface Staff {
  role: "super" | "organizer";
  competitionId: string | null;
}

const safeEq = (a: string, b: string) => {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
};

export async function staffFromCode(code: string | null | undefined): Promise<Staff | null> {
  const c = (code ?? "").trim();
  if (!c) return null;
  const secret = process.env.ADMIN_SECRET ?? "";
  if (secret && safeEq(c, secret)) return { role: "super", competitionId: null };
  const { data } = await db().from("competitions").select("id").eq("organizer_code", c).maybeSingle();
  if (data) return { role: "organizer", competitionId: data.id as string };
  return null;
}

const STAFF_MAX_FAILS = 5;
const STAFF_BLOCK_MS = 15 * 60_000;
const staffFails = new Map<string, { n: number; until: number }>();

const clientIp = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "local";

export async function requireStaff(req: Request): Promise<Staff> {
  const ip = clientIp(req);
  const now = Date.now();
  const f = staffFails.get(ip);
  if (f && f.until > now) {
    const min = Math.ceil((f.until - now) / 60_000);
    throw new HttpError(429, `Prea multe coduri greșite. Accesul staff de pe acest dispozitiv e blocat încă ${min} min.`);
  }
  const staff = await staffFromCode(req.headers.get("x-ss-code"));
  if (!staff) {
    if (staffFails.size > 10_000) staffFails.clear();
    const n = (f && !f.until ? f.n : 0) + 1;
    staffFails.set(ip, { n, until: n >= STAFF_MAX_FAILS ? now + STAFF_BLOCK_MS : 0 });
    throw new HttpError(401, "Cod de acces invalid.");
  }
  staffFails.delete(ip);
  return staff;
}

export function assertCompetition(staff: Staff, competitionId: string | null | undefined) {
  if (!competitionId) throw new HttpError(400, "Lipsește competiția.");
  if (staff.role === "organizer" && staff.competitionId !== competitionId) {
    throw new HttpError(403, "Codul de organizator nu are acces la această competiție.");
  }
  return competitionId;
}

export function requireSuper(staff: Staff) {
  if (staff.role !== "super") throw new HttpError(403, "Doar Super Admin poate face această operațiune.");
}

export async function seatFromToken(req: Request, opts: { approved?: boolean } = {}): Promise<JudgeSeat> {
  const token = (req.headers.get("x-ss-device") ?? "").trim();
  if (token.length < 20) throw new HttpError(401, "Dispozitiv neînregistrat. Intră din nou în juriu.");
  const { data } = await db().from("judge_seats").select("*").eq("device_token", token).maybeSingle();
  if (!data) throw new HttpError(401, "Locul de jurat a fost resetat. Intră din nou.");
  const seat = data as JudgeSeat;
  if (opts.approved && seat.status !== "approved") throw new HttpError(403, "Așteaptă aprobarea mesei tehnice.");
  return seat;
}
