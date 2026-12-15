export type ScoringFormula = "average" | "sum" | "trimmed_average";
export type PlacementMode = "thresholds" | "strict_rank";
export type CompetitionStatus = "draft" | "live" | "completed";
export type Visibility = "live_only" | "desk_ready" | "published";
export type EntryStatus = "pending" | "on_floor" | "completed" | "dns" | "postponed" | "reperform";
export type SeatStatus = "available" | "pending" | "approved";

export interface Competition {
  id: string;
  name: string;
  slug: string;
  event_date: string | null;
  location: string | null;
  logo_url: string | null;
  accent_color: string;
  organizer_code?: string;
  judge_join_code?: string;
  num_judges: number;
  scoring_formula: ScoringFormula;
  placement_mode: PlacementMode;
  anomaly_spread_threshold?: number;
  active_entry_id: string | null;
  status: CompetitionStatus;
  tie_break_order?: string[];
  collab_jury?: boolean;
  public_scores?: boolean;
  screen_qr?: boolean;
  created_at: string;
}

export interface ScaleLabel {
  value: number;
  label: string;
}

export interface Criterion {
  id: string;
  competition_id: string;
  name: string;
  short_name: string | null;
  description: string | null;
  context_hints: Record<string, string>;
  scale_labels: ScaleLabel[];
  min_score: number;
  max_score: number;
  step: number;
  tie_break_priority: number | null;
  sort_order: number;
}

export interface PlacementThreshold {
  id: string;
  competition_id: string;
  label: string;
  min_score: number;
  max_score: number;
  sort_order: number;
}

export interface SpecialAward {
  id: string;
  competition_id: string;
  name: string;
  prize_label: string | null;
  formats: string[];
  age_groups: string[];
  levels: string[];
  winner_count: number;
  sort_order: number;
  is_published: boolean;
}

export interface JudgeSeat {
  id: string;
  competition_id: string;
  seat_number: number;
  seat_pin?: string;
  judge_name: string | null;
  judge_title: string | null;
  signature_svg?: string | null;
  device_token?: string | null;
  status: SeatStatus;
  last_seen_at: string | null;
}

export interface CategoryVisibility {
  id: string;
  competition_id: string;
  age_group: string;
  level: string;
  format: string;
  visibility: Visibility;
}

export interface Entry {
  id: string;
  competition_id: string;
  start_number: number | null;
  run_order: number;
  entry_name: string;
  participants: string[];
  club_name: string | null;
  coach_name: string | null;
  age_group: string;
  level: string;
  format: string;
  status: EntryStatus;
  final_score?: number | null;
  computed_place?: number | null;
  placement_label?: string | null;
  is_locked: boolean;
}

export interface Score {
  id: string;
  competition_id: string;
  entry_id: string;
  seat_id: string;
  criteria_scores: Record<string, number>;
  penalties: number;
  total_score: number;
  notes: string | null;
  submitted_at: string;
  unlocked_for_edit: boolean;
  entered_by_desk?: boolean;
}

export interface TieBreak {
  id: string;
  competition_id: string;
  special_award_id: string | null;
  category_key: string;
  candidate_entry_ids: string[];
  status: "open" | "resolved";
  votes?: Record<string, string>;
  winner_entry_id: string | null;
  created_at: string;
}

export interface DeskAlert {
  id: string;
  competition_id: string;
  seat_id: string | null;
  entry_id: string | null;
  kind: string;
  message: string | null;
  resolved: boolean;
  created_at: string;
}

export interface CompetitionBundle {
  competition: Competition;
  criteria: Criterion[];
  thresholds: PlacementThreshold[];
  awards: SpecialAward[];
  seats: JudgeSeat[];
  visibility: CategoryVisibility[];
  entries: Entry[];
  scores: Score[];
  tieBreaks: TieBreak[];
  alerts: DeskAlert[];
  announcements: DeskAlert[];
}
