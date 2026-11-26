import type { PlacementMode, ScaleLabel, ScoringFormula } from "./types";

export interface RulebookCriterion {
  name: string;
  short_name: string;
  description?: string;
  min_score: number;
  max_score: number;
  step: number;
  tie_break_priority: number | null;
  context_hints?: Record<string, string>;
  scale_labels?: ScaleLabel[];
}

export interface RulebookExtraction {
  competition: {
    name?: string;
    event_date?: string;
    location?: string;
    num_judges?: number;
    scoring_formula?: ScoringFormula;
    placement_mode?: PlacementMode;
    anomaly_spread_threshold?: number;
  };
  criteria: RulebookCriterion[];
  placement_thresholds: { label: string; min_score: number; max_score: number }[];
  special_awards: { name: string; prize_label: string; formats: string[]; age_groups: string[]; levels: string[]; winner_count: number }[];
  warnings: string[];
}
