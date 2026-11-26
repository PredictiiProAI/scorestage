"use client";

export interface QueuedScore {
  key: string;
  entryId: string;
  payload: Record<string, unknown>;
  createdAt: number;
  lastError?: string;
}

const DB = "scorestage";
const STORE = "score_queue";
const LS = "ss_score_queue";

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

function lsRead(): QueuedScore[] {
  try {
    return JSON.parse(localStorage.getItem(LS) ?? "[]");
  } catch {
    return [];
  }
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await openDb();
  if (!db) return undefined;
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const r = fn(t.objectStore(STORE));
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export const scoreQueue = {
  async all(): Promise<QueuedScore[]> {
    try {
      const rows = await tx<QueuedScore[]>("readonly", (s) => s.getAll() as IDBRequest<QueuedScore[]>);
      if (rows) return rows.sort((a, b) => a.createdAt - b.createdAt);
    } catch {}
    return lsRead();
  },
  async put(item: QueuedScore) {
    try {
      if (await tx("readwrite", (s) => s.put(item))) return;
    } catch {}
    const list = lsRead().filter((x) => x.key !== item.key);
    list.push(item);
    localStorage.setItem(LS, JSON.stringify(list));
  },
  async remove(key: string) {
    try {
      await tx("readwrite", (s) => s.delete(key));
    } catch {}
    localStorage.setItem(LS, JSON.stringify(lsRead().filter((x) => x.key !== key)));
  },
};
