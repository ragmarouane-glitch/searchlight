import type { AiAnswer, AiEngine, Device } from "@/lib/domain/types";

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
