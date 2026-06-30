import type { Opportunity, PriorityBand, RawOpportunity } from "../types";

export function clampRating(n: number): number {
  if (!Number.isFinite(n)) return 3;
  return Math.min(5, Math.max(1, Math.round(n)));
}

const MAX_RAW = (5 * 5) / 1;

export function priorityScore(
  impact: number,
  confidence: number,
  effort: number,
): number {
  const i = clampRating(impact);
  const c = clampRating(confidence);
  const e = clampRating(effort);
  const raw = (i * c) / e;
  return Math.round((raw / MAX_RAW) * 100);
}

export function priorityBand(score: number): PriorityBand {
  if (score >= 60) return "high";
  if (score >= 35) return "medium";
  return "low";
}

export function scoreOpportunity(raw: RawOpportunity): Opportunity {
  const impact = clampRating(raw.impact);
  const confidence = clampRating(raw.confidence);
  const effort = clampRating(raw.effort);
  const priority = priorityScore(impact, confidence, effort);
  return {
    ...raw,
    impact,
    confidence,
    effort,
    priority,
    priorityBand: priorityBand(priority),
  };
}

export function rankOpportunities(raws: RawOpportunity[]): Opportunity[] {
  return raws
    .map(scoreOpportunity)
    .sort(
      (a, b) =>
        b.priority - a.priority || b.impact - a.impact || a.effort - b.effort,
    );
}
