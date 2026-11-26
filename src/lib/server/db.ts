import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../env";

let admin: SupabaseClient | null = null;

export function db() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? "";
  if (!SUPABASE_URL || !key) {
    throw new HttpError(500, "Serverul nu este configurat: lipsesc NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.");
  }
  if (!admin) {
    admin = createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return admin;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function must<T>(res: { data: T | null; error: { message: string } | null }, what = "operațiune"): T {
  if (res.error) throw new HttpError(500, `Eroare la ${what}: ${res.error.message}`);
  return res.data as T;
}

type Filter = { col: string; eq?: string; in?: string[] };

/** Citește toate rândurile (PostgREST limitează la 1000 pe cerere). */
export async function fetchAll<T>(table: string, columns: string, filters: Filter[], order = "id"): Promise<T[]> {
  const out: T[] = [];
  const size = 1000;
  for (let from = 0; ; from += size) {
    let q = db().from(table).select(columns);
    for (const f of filters) {
      if (f.in) q = q.in(f.col, f.in.length ? f.in : ["00000000-0000-0000-0000-000000000000"]);
      else q = q.eq(f.col, f.eq ?? "");
    }
    const { data, error } = await q.order(order, { ascending: true }).range(from, from + size - 1);
    if (error) throw new HttpError(500, `Eroare la citire ${table}: ${error.message}`);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < size) break;
  }
  return out;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function handle(fn: () => Promise<unknown>) {
  try {
    return json(await fn());
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: "Eroare internă a serverului." }, 500);
  }
}
