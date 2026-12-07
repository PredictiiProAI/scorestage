import "server-only";
import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { db, fetchAll, HttpError, must } from "./db";

const BUCKET = "scorestage-docs";
const ROOT = "snapshots";
const KEEP_MS = 30 * 24 * 3600_000;
const AUTO_MS = 15 * 60_000;
const MAX_AUTO = 120;

/** Ordinea de inserare (respectă cheile străine); ștergerea se face invers. */
const TABLES = [
  "criteria",
  "placement_thresholds",
  "special_awards",
  "judge_seats",
  "category_visibility",
  "entries",
  "scores",
  "tie_breaks",
  "desk_alerts",
] as const;

type Row = Record<string, unknown>;
interface Snapshot {
  v: 1;
  created_at: string;
  reason: string;
  competition: Row;
  tables: Record<string, Row[]>;
}

export interface SnapshotInfo {
  file: string;
  reason: string;
  created_at: string;
  entries: number;
  scores: number;
  size?: number;
  hash?: string;
  compressed: boolean;
}

export interface DeletedInfo {
  competitionId: string;
  name: string;
  deleted_at: string;
  file: string;
}

let ready: Promise<void> | null = null;
const store = () => db().storage.from(BUCKET);
function ensureBucket() {
  ready ??= db()
    .storage.createBucket(BUCKET, { public: false })
    .then(() => undefined, () => undefined);
  return ready;
}

const FILE_RE = /^(\d{13})_([a-zA-Z]+)_(\d+)_(\d+)(?:_([0-9a-f]{12}))?\.json(\.gz)?$/;
function parseFile(file: string, size?: number): SnapshotInfo | null {
  const m = FILE_RE.exec(file);
  if (!m) return null;
  return { file, reason: m[2], created_at: new Date(Number(m[1])).toISOString(), entries: Number(m[3]), scores: Number(m[4]), size, hash: m[5], compressed: !!m[6] };
}

async function listFiles(competitionId: string) {
  await ensureBucket();
  const { data, error } = await store().list(`${ROOT}/${competitionId}`, { limit: 1000, sortBy: { column: "name", order: "desc" } });
  if (error) throw new HttpError(500, `Nu pot citi copiile de siguranță: ${error.message}`);
  return (data ?? [])
    .map((f) => parseFile(f.name, (f.metadata as { size?: number } | null)?.size))
    .filter((f): f is SnapshotInfo => !!f)
    .sort((a, b) => b.file.localeCompare(a.file));
}

/** Amprenta conținutului (fără „văzut ultima dată” al juraților), ca să nu salvăm de două ori aceeași stare. */
function fingerprint(competition: Row, tables: Record<string, Row[]>) {
  const seats = (tables.judge_seats ?? []).map((r) => ({ ...r, last_seen_at: null }));
  return createHash("sha256").update(JSON.stringify({ competition, tables: { ...tables, judge_seats: seats } })).digest("hex").slice(0, 12);
}

async function readSnapshot(path: string) {
  const { data: blob, error } = await store().download(path);
  if (error || !blob) return null;
  const buf = Buffer.from(await blob.arrayBuffer());
  const raw = buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf;
  return JSON.parse(raw.toString("utf8")) as Snapshot;
}

async function writeSnapshot(competitionId: string, snap: Snapshot) {
  const t = snap.tables;
  const hash = fingerprint(snap.competition, t);
  const file = `${Date.parse(snap.created_at)}_${snap.reason.replace(/[^a-zA-Z]/g, "")}_${(t.entries ?? []).length}_${(t.scores ?? []).length}_${hash}.json.gz`;
  const { error } = await store().upload(`${ROOT}/${competitionId}/${file}`, gzipSync(JSON.stringify(snap), { level: 9 }), {
    contentType: "application/gzip",
    upsert: true,
  });
  if (error) throw new HttpError(500, `Nu am putut salva copia de siguranță, așa că operațiunea a fost oprită: ${error.message}`);
  return file;
}

export async function listSnapshots(competitionId: string) {
  return listFiles(competitionId);
}

async function prune(competitionId: string) {
  const files = await listFiles(competitionId);
  const now = Date.now();
  const autos = files.filter((f) => f.reason === "auto");
  const old = files.filter((f) => now - Date.parse(f.created_at) > KEEP_MS || autos.indexOf(f) >= MAX_AUTO);
  if (old.length) await store().remove(old.map((f) => `${ROOT}/${competitionId}/${f.file}`));
}

async function readCurrent(competitionId: string, reason: string): Promise<Snapshot> {
  const comp = must(await db().from("competitions").select("*").eq("id", competitionId).maybeSingle(), "citire competiție") as Row | null;
  if (!comp) throw new HttpError(404, "Competiția nu există.");
  const rows = await Promise.all(TABLES.map((t) => fetchAll<Row>(t, "*", [{ col: "competition_id", eq: competitionId }])));
  return { v: 1, created_at: new Date().toISOString(), reason, competition: comp, tables: Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])) };
}

/** Salvează o copie completă (comprimată) a competiției. Aruncă eroare dacă nu reușește, ca operațiunea riscantă să nu continue. */
export async function takeSnapshot(competitionId: string, reason: string): Promise<SnapshotInfo> {
  await ensureBucket();
  const file = await writeSnapshot(competitionId, await readCurrent(competitionId, reason));
  await prune(competitionId).catch(() => {});
  return parseFile(file)!;
}

const lastAuto = new Map<string, number>();

/** Copie automată la 15 minute, doar cât competiția este Live și doar dacă s-a schimbat ceva de la ultima copie. */
export async function maybeAutoSnapshot(competitionId: string) {
  const now = Date.now();
  if (now - (lastAuto.get(competitionId) ?? 0) < AUTO_MS) return;
  lastAuto.set(competitionId, now);
  const { data } = await db().from("competitions").select("status").eq("id", competitionId).maybeSingle();
  if ((data as { status?: string } | null)?.status !== "live") return;
  const files = await listFiles(competitionId);
  const latest = files.find((f) => f.reason === "auto");
  if (latest && now - Date.parse(latest.created_at) < AUTO_MS) {
    lastAuto.set(competitionId, Date.parse(latest.created_at));
    return;
  }
  const snap = await readCurrent(competitionId, "auto");
  const hash = fingerprint(snap.competition, snap.tables);
  if (files.some((f) => f.hash === hash)) return;
  await writeSnapshot(competitionId, snap);
  await prune(competitionId).catch(() => {});
}

/** Comprimă copiile vechi și elimină copiile automate identice cu una mai nouă. Conținutul păstrat nu se pierde. */
export async function compactSnapshots(competitionId: string) {
  const files = await listFiles(competitionId);
  const start = Date.now();
  let compressed = 0;
  let removed = 0;
  const seen = new Set<string>();
  for (const f of files) {
    if (Date.now() - start > 50_000) break;
    let hash = f.hash;
    let file = f.file;
    if (!f.compressed || !hash) {
      const snap = await readSnapshot(`${ROOT}/${competitionId}/${f.file}`);
      if (!snap) continue;
      file = await writeSnapshot(competitionId, snap);
      hash = parseFile(file)!.hash;
      if (file !== f.file) await store().remove([`${ROOT}/${competitionId}/${f.file}`]);
      compressed++;
    }
    if (f.reason === "auto" && hash && seen.has(hash)) {
      await store().remove([`${ROOT}/${competitionId}/${file}`]);
      removed++;
    } else if (hash) seen.add(hash);
  }
  const left = (await listFiles(competitionId)).filter((f) => !f.compressed).length;
  return { compressed, removed, left };
}

export async function markDeleted(competitionId: string, name: string, file: string) {
  const info: DeletedInfo = { competitionId, name, deleted_at: new Date().toISOString(), file };
  await store().upload(`${ROOT}/deleted/${competitionId}.json`, Buffer.from(JSON.stringify(info)), { contentType: "application/json", upsert: true });
}

export async function listDeleted(): Promise<DeletedInfo[]> {
  await ensureBucket();
  const { data } = await store().list(`${ROOT}/deleted`, { limit: 200 });
  const out: DeletedInfo[] = [];
  for (const f of data ?? []) {
    if (!f.name.endsWith(".json")) continue;
    const { data: blob } = await store().download(`${ROOT}/deleted/${f.name}`);
    if (!blob) continue;
    try {
      const info = JSON.parse(await blob.text()) as DeletedInfo;
      if (Date.now() - Date.parse(info.deleted_at) <= KEEP_MS) out.push(info);
    } catch {}
  }
  return out.sort((a, b) => b.deleted_at.localeCompare(a.deleted_at));
}

async function insertChunks(table: string, rows: Row[]) {
  for (let i = 0; i < rows.length; i += 500) must(await db().from(table).insert(rows.slice(i, i + 500)), `recuperare ${table}`);
}

/** Readuce competiția exact la starea din copie. Starea curentă se salvează înainte, ca recuperarea să poată fi anulată. */
export async function restoreSnapshot(competitionId: string, file: string) {
  if (!FILE_RE.test(file)) throw new HttpError(400, "Copie invalidă.");
  await ensureBucket();
  const snap = await readSnapshot(`${ROOT}/${competitionId}/${file}`);
  if (!snap) throw new HttpError(404, "Copia nu mai există.");
  if (snap.v !== 1 || snap.competition?.id !== competitionId) throw new HttpError(400, "Copia nu aparține acestei competiții.");

  const { data: existing } = await db().from("competitions").select("id").eq("id", competitionId).maybeSingle();
  const comp = { ...snap.competition, active_entry_id: null };
  if (existing) {
    await takeSnapshot(competitionId, "beforeRestore");
    must(await db().from("competitions").update({ active_entry_id: null }).eq("id", competitionId), "recuperare");
    for (const t of [...TABLES].reverse()) must(await db().from(t).delete().eq("competition_id", competitionId), `recuperare ${t}`);
    must(await db().from("competitions").update(comp).eq("id", competitionId), "recuperare competiție");
  } else {
    must(await db().from("competitions").insert(comp), "recuperare competiție");
  }
  for (const t of TABLES) await insertChunks(t, snap.tables[t] ?? []);
  if (snap.competition.active_entry_id) {
    must(await db().from("competitions").update({ active_entry_id: snap.competition.active_entry_id }).eq("id", competitionId), "recuperare");
  }
  await store().remove([`${ROOT}/deleted/${competitionId}.json`]);
  return { ok: true };
}

/** Șterge definitiv copiile unei competiții deja șterse (ex. competiții de test). */
export async function forgetDeleted(competitionId: string) {
  const { data } = await db().from("competitions").select("id").eq("id", competitionId).maybeSingle();
  if (data) throw new HttpError(400, "Competiția există; copiile ei nu se șterg manual.");
  const files = await listFiles(competitionId);
  const paths = [...files.map((f) => `${ROOT}/${competitionId}/${f.file}`), `${ROOT}/deleted/${competitionId}.json`];
  await store().remove(paths);
  return { ok: true };
}
