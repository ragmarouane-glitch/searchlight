import type { AiAnswer, AiEngine, Device } from "@/lib/domain/types";
import type { CountryRow, CountryScope, DomainMetrics, ReferringDomain } from "@/lib/domain/overview";

export interface RankQuery {
  keyword: string;
  domain: string;
  country: string;
  language: string;
  device: Device;
}

export interface RankLookup {
  position: number | null;
  url: string | null;
  hasAiOverview: boolean;
}

/** Google SERP data. Live: DataForSEO. Without credentials: deterministic mock data. */
export interface SerpProvider {
  readonly name: string;
  checkRank(q: RankQuery): Promise<RankLookup>;
}

export interface AiQuery {
  engine: AiEngine;
  prompt: string;
  country: string;
  /** Run index, so repeated runs of the same prompt can differ. */
  run: number;
}

/** Answers from AI engines (ChatGPT, Gemini, Perplexity, AI Overviews). */
export interface AiEngineProvider {
  readonly name: string;
  ask(q: AiQuery): Promise<AiAnswer>;
}

export interface DomainQuery {
  domain: string;
  /** "WW" for worldwide, otherwise an ISO country code. */
  scope: CountryScope;
  device: Device;
  /** The project's main market, which gets the largest share of traffic in mock data. */
  homeCountry: string;
}

/**
 * Domain-level SEO metrics: authority, traffic estimates, keywords, backlinks.
 * Live: DataForSEO Labs + Backlinks APIs. Without credentials: deterministic mock data.
 */
export interface SeoMetricsProvider {
  readonly name: string;
  getDomainMetrics(q: DomainQuery): Promise<DomainMetrics>;
  getCountryBreakdown(q: Omit<DomainQuery, "scope">): Promise<Omit<CountryRow, "aiVisibility" | "aiMentions" | "measured">[]>;
  getReferringDomains(domain: string, limit: number): Promise<ReferringDomain[]>;
}
