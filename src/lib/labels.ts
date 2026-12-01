import type { CompetitionStatus, EntryStatus, PlacementMode, ScoringFormula, SeatStatus, Visibility } from "./types";

export const ENTRY_STATUS_LABEL: Record<EntryStatus, string> = {
  pending: "În așteptare",
  on_floor: "Pe scenă",
  completed: "Încheiat",
  dns: "Absent (DNS)",
  postponed: "Amânat",
  reperform: "Reevoluare",
};

export const ENTRY_STATUS_COLOR: Record<EntryStatus, string> = {
  pending: "bg-white/[0.07] text-slate-300",
  on_floor: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/40 shadow-[0_0_14px_-4px_rgb(16_185_129/0.7)]",
  completed: "bg-sky-500/15 text-sky-300 ring-sky-400/30",
  dns: "bg-rose-500/15 text-rose-300 ring-rose-400/30",
  postponed: "bg-amber-500/15 text-amber-300 ring-amber-400/30",
  reperform: "bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-400/30",
};

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  live_only: "Doar live",
  desk_ready: "Verificat (masă)",
  published: "Publicat",
};

export const COMPETITION_STATUS_LABEL: Record<CompetitionStatus, string> = {
  draft: "Ciornă",
  live: "Live",
  completed: "Încheiată",
};

export const FORMULA_LABEL: Record<ScoringFormula, string> = {
  average: "Medie",
  sum: "Sumă",
  trimmed_average: "Medie fără extreme",
};

export const PLACEMENT_LABEL: Record<PlacementMode, string> = {
  thresholds: "Praguri (ex. Aur/Argint/Bronz)",
  strict_rank: "Clasament strict (locul 1, 2, 3…)",
};

export const SEAT_STATUS_LABEL: Record<SeatStatus, string> = {
  available: "Liber",
  pending: "Așteaptă aprobare",
  approved: "Aprobat",
};

export const fmtScore = (n: number | null | undefined, d = 2) =>
  n === null || n === undefined || !Number.isFinite(Number(n))
    ? "—"
    : Number(n).toLocaleString("ro-RO", { minimumFractionDigits: 0, maximumFractionDigits: d });

export const fmtDate = (d: string | null | undefined) =>
  d ? new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Bucharest" }).format(new Date(d)) : "";

export const placeLabel = (p: number | null | undefined) => (p ? `Locul ${p}` : "—");

export const clubCoach = (e: { club_name?: string | null; coach_name?: string | null }) =>
  [e.club_name, e.coach_name ? `Antrenor: ${e.coach_name}` : null].filter(Boolean).join(" · ");

export const members = (e: { entry_name: string; participants: string[] }) => {
  const k = (x: string) => x.trim().toLowerCase();
  const list = e.participants.map((p) => p.trim()).filter(Boolean);
  return list.length === 1 && k(list[0]) === k(e.entry_name) ? [] : list;
};

export const membersShort = (e: { entry_name: string; participants: string[] }, max = 3) => {
  const m = members(e);
  return m.length <= max ? m.join(", ") : `${m.slice(0, max - 1).join(", ")} +${m.length - max + 1}`;
};
