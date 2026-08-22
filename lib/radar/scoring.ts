import { COLLISION_WINDOW_DAYS, PRIORITY_BANDS, SCORE_MAX, type Vertical } from "./constants";
import { signalDecay } from "./decay";

export interface ScoreInput {
  vertical: Vertical;
  manualWorkPresent: boolean;
  urgencyPresent: boolean;
  evidenceConfidence: number;
  independentSignalTypes: string[];
  sourceCount: number;
  observedAt: Date;
  companyHasDomain: boolean;
  likelyBuyerKnown: boolean;
}

export interface ScoreResult {
  total: number;
  evidenceConfidence: number;
  components: {
    icp: number;
    pain: number;
    signalStrength: number;
    urgency: number;
    solutionFit: number;
    economic: number;
    accessibility: number;
  };
  reasons: string[];
  priorityLabel: string;
}

export function priorityLabel(score: number): string {
  return PRIORITY_BANDS.find((band) => score >= band.min)?.label ?? "MONITOR";
}

export function scoreOpportunity(input: ScoreInput): ScoreResult {
  const reasons: string[] = [];
  const decay = signalDecay(input.observedAt);
  const components = {
    icp: SCORE_MAX.icp,
    pain: input.manualWorkPresent ? SCORE_MAX.pain : 8,
    signalStrength: Math.min(SCORE_MAX.signalStrength, 5 + input.independentSignalTypes.length * 4 + Math.min(input.sourceCount, 2)),
    urgency: input.urgencyPresent ? SCORE_MAX.urgency : 5,
    solutionFit: input.manualWorkPresent ? SCORE_MAX.solutionFit : 7,
    economic: input.vertical === "finance" || input.vertical === "medtech" ? SCORE_MAX.economic : 6,
    accessibility: input.companyHasDomain ? 4 : 1
  };
  if (input.likelyBuyerKnown) components.accessibility = SCORE_MAX.accessibility;
  if (input.manualWorkPresent) reasons.push("manual_work_present");
  if (input.urgencyPresent) reasons.push("urgency_present");
  if (input.independentSignalTypes.length >= 2) reasons.push("independent_signal_collision");
  if (decay.multiplier < 1) reasons.push(`recency_decay:${decay.label}`);

  const rawTotal = Object.values(components).reduce((sum, value) => sum + value, 0);
  const total = Math.round(rawTotal * decay.multiplier);
  return {
    total: Math.max(0, Math.min(100, total)),
    evidenceConfidence: input.evidenceConfidence,
    components,
    reasons,
    priorityLabel: priorityLabel(total)
  };
}

export interface CollisionSignal {
  id: string;
  signalType: string;
  sourceItemId: string;
  discoveredAt: Date;
}

export function detectCollision(signals: CollisionSignal[], now = new Date()): { collided: boolean; signalIds: string[]; reasons: string[] } {
  const cutoff = new Date(now.getTime() - COLLISION_WINDOW_DAYS * 86400000);
  const active = signals.filter((signal) => signal.discoveredAt >= cutoff);
  const uniqueTypes = new Set(active.map((signal) => signal.signalType));
  const uniqueSources = new Set(active.map((signal) => signal.sourceItemId));
  const collided = uniqueTypes.size >= 2 && uniqueSources.size >= 2;
  return {
    collided,
    signalIds: collided ? active.map((signal) => signal.id) : [],
    reasons: collided ? ["independent_signal_types", "independent_sources"] : ["insufficient_independent_collision"]
  };
}
