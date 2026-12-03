import type { RankResult } from "./types";
import type { VisibilityStats } from "./visibility";

/** Approximate organic click-through rate by position (industry averages, rounded). */
const CTR_TOP10 = [0.28, 0.15, 0.1, 0.07, 0.05, 0.04, 0.03, 0.025, 0.02, 0.018];

export function ctrForPosition(position: number | null): number {
  if (position === null || position < 1) return 0;
  if (position <= 10) return CTR_TOP10[position - 1];
  if (position <= 20) return 0.005;
  return 0;
}

/**
 * Search visibility 0..1: the share of possible clicks the domain captures,
 * weighted by search volume (keywords with unknown volume count as 1).
 */
export function searchVisibility(ranks: RankResult[]): number {
  if (ranks.length === 0) return 0;
  let got = 0;
  let max = 0;
  for (const r of ranks) {
    const w = r.volume ?? 1;
    got += w * ctrForPosition(r.position);
    max += w * CTR_TOP10[0];
  }
  return max ? got / max : 0;
}

/** AI visibility 0..1: mostly how often the brand is mentioned, partly how often it is cited. */
export function aiVisibility(stats: VisibilityStats): number {
  return 0.7 * stats.mentionRate + 0.3 * stats.citationRate;
}

/** One combined Search & AI visibility score, 0..100. */
export function combinedScore(ranks: RankResult[], stats: VisibilityStats): number {
  return Math.round(100 * (0.5 * searchVisibility(ranks) + 0.5 * aiVisibility(stats)));
}
