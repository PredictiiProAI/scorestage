"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { publicGet, type ApiError } from "@/lib/client/api";
import { later, useLiveRefresh } from "@/lib/client/live";
import type { PublicScore, PublicSeat } from "@/lib/client/pdf";
import type { Announcement } from "@/lib/announce";
import { categoryKey, revealedEntries } from "@/lib/scoring";
import type { CategoryVisibility, Competition, Criterion, Entry, PlacementThreshold, SpecialAward, Visibility } from "@/lib/types";

export interface PublicData {
  competition: Competition;
  criteria: Criterion[];
  thresholds: PlacementThreshold[];
  visibility: CategoryVisibility[];
  seats: PublicSeat[];
  entries: Entry[];
  scores: PublicScore[];
  awards: (SpecialAward & { winners: string[] })[];
  announcements?: Announcement[];
}

export function usePublicEvent(slug: string, pollMs = 20000) {
  const [data, setData] = useState<PublicData | null>(null);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const load = useCallback(async () => {
    try {
      setData(await publicGet<PublicData>(`/api/public/${encodeURIComponent(slug)}`));
      setError("");
      setNotFound(false);
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 404) setNotFound(true);
      setError(err.message);
    }
  }, [slug]);
  useEffect(() => later(load), [load]);
  const connected = useLiveRefresh(data?.competition.id, load, {
    tables: ["competitions", "entries", "category_visibility", "special_awards", "tie_breaks", "desk_alerts"],
    pollMs,
    debounceMs: 800,
  });
  const visOf = useMemo(() => {
    const m = new Map((data?.visibility ?? []).map((v) => [categoryKey(v), v.visibility]));
    return (k: string): Visibility => m.get(k) ?? "live_only";
  }, [data?.visibility]);
  const isPub = useMemo(() => {
    const revealed = revealedEntries(data?.visibility ?? []);
    return (e: Pick<Entry, "id" | "age_group" | "level" | "format">) => visOf(categoryKey(e)) === "published" || revealed.has(e.id);
  }, [data?.visibility, visOf]);
  return { data, error, notFound, connected, visOf, isPub, reload: load };
}
