export const VERTICALS = ["finance", "edtech", "medtech"] as const;
export type Vertical = (typeof VERTICALS)[number];
export type VerticalOrUnknown = Vertical | "unknown";

export const TERM_TYPES = ["job_title", "pain_keyword", "trigger_keyword"] as const;
export type TermType = (typeof TERM_TYPES)[number];

export const SOURCE_TYPES = ["greenhouse", "ashby", "lever", "search", "web", "synthetic"] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const SIGNAL_STATUSES = ["candidate", "accepted", "rejected", "needs_review"] as const;
export type SignalStatus = (typeof SIGNAL_STATUSES)[number];

export const PRIORITY_BANDS = [
  { label: "PRIORITY", min: 85 },
  { label: "QUALIFIED", min: 70 },
  { label: "RESEARCH", min: 50 },
  { label: "MONITOR", min: 0 }
] as const;

export const SCORE_MAX = {
  icp: 20,
  pain: 20,
  signalStrength: 15,
  urgency: 15,
  solutionFit: 15,
  economic: 10,
  accessibility: 5
} as const;

export const COLLISION_WINDOW_DAYS = 45;

export const DECAY_WINDOWS = [
  { maxAgeDays: 7, multiplier: 1, label: "fresh" },
  { maxAgeDays: 14, multiplier: 0.85, label: "slightly_reduced" },
  { maxAgeDays: 30, multiplier: 0.65, label: "reduced" },
  { maxAgeDays: 45, multiplier: 0.4, label: "substantially_reduced" },
  { maxAgeDays: Number.POSITIVE_INFINITY, multiplier: 0, label: "inactive" }
] as const;

export const DEFAULT_LIMITS = {
  maxSearchQueriesPerDay: 25,
  maxAiItemsPerDay: 75,
  maxPagesFetchedPerDay: 150,
  maxSourceTextChars: 30000
} as const;
