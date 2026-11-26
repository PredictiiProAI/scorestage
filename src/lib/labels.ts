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
  pending: "bg-slate-700 text-slate-200",
  on_floor: "bg-emerald-600 text-white",
  completed: "bg-sky-700 text-white",
  dns: "bg-rose-800 text-rose-100",
  postponed: "bg-amber-700 text-amber-50",
  reperform: "bg-fuchsia-700 text-white",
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
