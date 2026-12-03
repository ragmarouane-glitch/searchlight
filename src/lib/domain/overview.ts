/** Domain-level SEO metrics shown on the overview page (authority, traffic, keywords, links). */

import type { Device } from "./types";

export type { Device };

/** "WW" means worldwide (all countries added up). */
export type CountryScope = "WW" | string;

export interface TrafficPoint {
  /** First day of the month, YYYY-MM-01. */
  month: string;
  organic: number;
  paid: number;
}

/** Keywords the domain ranks for, grouped by Google position. */
export interface PositionBuckets {
  top3: number;
  top10: number;
  top20: number;
  top50: number;
  top100: number;
  /** Keywords where the domain is shown or cited in an AI Overview. */
  aiOverview: number;
  /** Keywords where the domain owns another SERP feature (snippet, video, local pack…). */
  serpFeatures: number;
}

export interface DomainMetrics {
  /** 0 to 100, from referring domains and their quality. */
  authority: number;
  organicTraffic: number;
  organicTrafficChange: number;
  paidTraffic: number;
  paidTrafficChange: number;
  organicKeywords: number;
  organicKeywordsChange: number;
  paidKeywords: number;
  paidKeywordsChange: number;
  referringDomains: number;
  referringDomainsChange: number;
  backlinks: number;
  backlinksChange: number;
  /** Monthly estimates, oldest first. */
  history: TrafficPoint[];
  positions: PositionBuckets;
}

export interface CountryRow {
  country: string;
  name: string;
  organicTraffic: number;
  /** Share of the domain's worldwide organic traffic, 0..1. */
  trafficShare: number;
  organicKeywords: number;
  /** Share of AI answers (tracked prompts) that mention the brand, 0..1. */
  aiVisibility: number;
  aiMentions: number;
  /** True when the AI numbers come from the project's own checked prompts. */
  measured: boolean;
}

export interface ReferringDomain {
  domain: string;
  authority: number;
  backlinks: number;
  firstSeen: string;
}

/** Relative change between two numbers, or 0 when there is no base. */
export function change(current: number, previous: number): number {
  if (!previous) return 0;
  return (current - previous) / previous;
}

/** Sum of the ranking buckets (top 100 in total). */
export function rankedKeywords(p: PositionBuckets): number {
  return p.top3 + p.top10 + p.top20 + p.top50 + p.top100;
}

/** 1,284 / 12.9K / 4.2M */
export function compact(n: number): string {
  const abs = Math.abs(n);
  if (abs < 10_000) return Math.round(n).toLocaleString("en-US");
  if (abs < 1_000_000) return `${(n / 1000).toFixed(abs < 100_000 ? 1 : 0).replace(/\.0$/, "")}K`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}
