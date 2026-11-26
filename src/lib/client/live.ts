"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { browserSupabase } from "../supabase-browser";

const TABLES = [
  "competitions",
  "judge_seats",
  "entries",
  "scores",
  "tie_breaks",
  "category_visibility",
  "special_awards",
  "desk_alerts",
] as const;

/**
 * Abonare Realtime la schimbările unei competiții. Evenimentele sunt doar semnal:
 * datele se reîncarcă prin API (care aplică regulile de vizibilitate).
 * Reîncarcă și la revenirea în aplicație / reconectare, plus un polling de siguranță.
 */
export function useLiveRefresh(
  competitionId: string | null | undefined,
  refresh: () => void,
  opts: { tables?: readonly string[]; pollMs?: number; debounceMs?: number } = {},
) {
  const ref = useRef(refresh);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    ref.current = refresh;
  });
  const tablesKey = (opts.tables ?? TABLES).join(",");
  const pollMs = opts.pollMs ?? 15000;
  const debounceMs = opts.debounceMs ?? 400;

  useEffect(() => {
    if (!competitionId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const trigger = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => ref.current(), debounceMs);
    };
    const sb = browserSupabase();
    const channel = sb?.channel(`ss-${competitionId}-${Math.random().toString(36).slice(2)}`);
    if (sb && channel) {
      for (const table of tablesKey.split(",")) {
        channel.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table,
            filter: table === "competitions" ? `id=eq.${competitionId}` : `competition_id=eq.${competitionId}`,
          },
          trigger,
        );
      }
      channel.subscribe((status) => {
        setConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") trigger();
      });
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") trigger();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", trigger);
    window.addEventListener("focus", trigger);
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") ref.current();
    }, pollMs);
    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", trigger);
      window.removeEventListener("focus", trigger);
      if (sb && channel) sb.removeChannel(channel);
    };
  }, [competitionId, tablesKey, pollMs, debounceMs]);

  return connected;
}

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

/** Rulează `fn` după randare (în afara corpului efectului); returnează funcția de anulare. */
export function later(fn: () => unknown) {
  const id = setTimeout(fn, 0);
  return () => clearTimeout(id);
}
