import "server-only";
import { randomToken } from "./data";
import { db } from "./db";

const BUCKET = "scorestage-docs";
let ready: Promise<void> | null = null;

function ensureBucket() {
  ready ??= db()
    .storage.createBucket(BUCKET, { public: false })
    .then(() => undefined, () => undefined);
  return ready;
}

/** Păstrează regulamentul încărcat până la aplicarea în competiție. */
export async function savePendingRulebook(data: Buffer, mimeType: string): Promise<string | null> {
  await ensureBucket();
  const key = `pending/${randomToken().slice(0, 24)}`;
  const { error } = await db().storage.from(BUCKET).upload(key, data, { contentType: mimeType, upsert: true });
  return error ? null : key;
}

export async function attachRulebook(competitionId: string, key: string) {
  if (!/^pending\/[A-Za-z0-9]{24}$/.test(key)) return false;
  await ensureBucket();
  const store = db().storage.from(BUCKET);
  const target = `rulebooks/${competitionId}`;
  await store.remove([target]);
  const { error } = await store.move(key, target);
  return !error;
}

export async function loadRulebook(competitionId: string): Promise<{ mimeType: string; data: Buffer } | null> {
  const { data, error } = await db().storage.from(BUCKET).download(`rulebooks/${competitionId}`);
  if (error || !data) return null;
  return { mimeType: data.type || "application/pdf", data: Buffer.from(await data.arrayBuffer()) };
}
