"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { staffApi } from "@/lib/client/api";
import { later, useLiveRefresh } from "@/lib/client/live";
import type { CompetitionBundle } from "@/lib/types";
import { toast } from "../ui";

const QUIET = new Set(["setActive", "heartbeat"]);

export function useBundle(competitionId: string | null, live = true) {
  const [bundle, setBundle] = useState<CompetitionBundle | null>(null);
  const [error, setError] = useState("");
  const lastError = useRef("");
  const seq = useRef(0);
  const applied = useRef(0);
  const load = useCallback(async () => {
    if (!competitionId) return;
    const my = ++seq.current;
    try {
      const data = await staffApi<CompetitionBundle>("get", { competitionId });
      // Cererile pot reveni în altă ordine: nu lăsăm un răspuns vechi să rescrie unul mai nou.
      if (my < applied.current) return;
      applied.current = my;
      setBundle(data);
      setError("");
      lastError.current = "";
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      if (lastError.current !== msg) toast.error(`Datele nu s-au putut actualiza: ${msg}`);
      lastError.current = msg;
    }
  }, [competitionId]);
  useEffect(() => later(load), [load]);
  const connected = useLiveRefresh(live ? competitionId : null, load, { pollMs: 20000 });
  return { bundle: bundle?.competition.id === competitionId ? bundle : null, error, reload: load, connected };
}

export function useAction(competitionId: string | null, reload: () => Promise<void> | void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const run = useCallback(
    async (action: string, body: Record<string, unknown> = {}, key = action) => {
      setBusy(key);
      setError("");
      try {
        const r = await staffApi(action, { competitionId, ...body });
        await reload();
        if (!QUIET.has(action)) toast.success("Modificare salvată");
        return r;
      } catch (e) {
        setError((e as Error).message);
        toast.error((e as Error).message);
        return null;
      } finally {
        setBusy(null);
      }
    },
    [competitionId, reload],
  );
  return { run, busy, error, setError };
}
