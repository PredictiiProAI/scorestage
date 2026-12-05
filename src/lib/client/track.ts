"use client";

import { useEffect, useRef } from "react";

const BEAT_MS = 60000;

function visitorId() {
  try {
    let v = localStorage.getItem("ss_vid");
    if (!v) {
      v = crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem("ss_vid", v);
    }
    return v;
  } catch {
    return "";
  }
}

function source() {
  try {
    const q = new URLSearchParams(location.search).get("src");
    if (q === "qr") return "qr";
    const r = document.referrer ? new URL(document.referrer).hostname : "";
    if (!r || r === location.hostname) return "direct";
    return /facebook|instagram|whatsapp|t\.co|twitter|tiktok|telegram|messenger|viber/i.test(r) ? "social" : "link";
  } catch {
    return "direct";
  }
}

function device(page: "public" | "tv") {
  if (page === "tv") return "tv";
  const w = Math.min(screen.width, screen.height);
  if (/iPad|Tablet/i.test(navigator.userAgent) || (/Android/i.test(navigator.userAgent) && !/Mobile/i.test(navigator.userAgent))) return "tablet";
  if (/Mobi|iPhone|Android/i.test(navigator.userAgent) || w < 600) return "phone";
  return "desktop";
}

/** Trimite discret o vizită + un semnal pe minut cât pagina e vizibilă. Erorile sunt ignorate. */
export function useTrack(competitionId: string | undefined, page: "public" | "tv", favs?: { entries: string[]; clubs: string[] }) {
  const favRef = useRef(favs);
  useEffect(() => {
    favRef.current = favs;
  });
  useEffect(() => {
    if (!competitionId) return;
    const v = visitorId();
    if (!v) return;
    const s = source();
    const d = device(page);
    const send = (view: boolean) => {
      if (document.visibilityState !== "visible") return;
      const f = favRef.current;
      try {
        fetch("/api/public/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ c: competitionId, v, p: page, s, d, view, clubs: f?.clubs ?? [], fe: f?.entries.length ?? 0 }),
          keepalive: true,
        }).catch(() => {});
      } catch {}
    };
    const first = setTimeout(() => send(true), 1500);
    const t = setInterval(() => send(false), BEAT_MS);
    const onVis = () => document.visibilityState === "visible" && send(false);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearTimeout(first);
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [competitionId, page]);
}
