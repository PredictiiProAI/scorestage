import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";

const BUCKET = "scorestage-docs";
const MAX_BYTES = 800_000;
const TYPES: Record<string, (b: Buffer) => boolean> = {
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8,
  "image/webp": (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
};
let ready: Promise<void> | null = null;
const ensureBucket = () => (ready ??= db().storage.createBucket(BUCKET, { public: false }).then(() => undefined, () => undefined));
const key = (competitionId: string) => `logos/${competitionId}`;

/** Salvează logo-ul și întoarce adresa publică (versionată, ca să poată fi ținută în cache). */
export async function saveLogo(competitionId: string, base64: string, mimeType: string): Promise<string> {
  const data = Buffer.from(base64, "base64");
  if (!TYPES[mimeType]?.(data)) throw new Error("Imaginea trebuie să fie PNG, JPG sau WEBP.");
  if (data.length > MAX_BYTES) throw new Error("Imaginea e prea mare.");
  await ensureBucket();
  const { error } = await db().storage.from(BUCKET).upload(key(competitionId), data, { contentType: mimeType, upsert: true });
  if (error) throw new Error(error.message);
  return `/api/public/logo/${competitionId}?v=${createHash("sha1").update(data).digest("hex").slice(0, 10)}`;
}

export async function loadLogo(competitionId: string): Promise<{ mimeType: string; data: Buffer } | null> {
  const { data, error } = await db().storage.from(BUCKET).download(key(competitionId));
  if (error || !data) return null;
  return { mimeType: data.type || "image/png", data: Buffer.from(await data.arrayBuffer()) };
}

export async function removeLogo(competitionId: string) {
  await db().storage.from(BUCKET).remove([key(competitionId)]);
}
