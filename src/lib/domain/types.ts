export type AiEngine = "chatgpt" | "gemini" | "perplexity" | "google_ai_overview";

export const AI_ENGINES: AiEngine[] = ["chatgpt", "gemini", "perplexity", "google_ai_overview"];

export const ENGINE_LABELS: Record<AiEngine, string> = {
  chatgpt: "ChatGPT",
  gemini: "Gemini",
  perplexity: "Perplexity",
  google_ai_overview: "Google AI Overviews",
};

export type Device = "desktop" | "mobile";

/** A brand we look for in AI answers: the client or one of its competitors. */
export interface Brand {
  name: string;
  domain: string;
  /** Other spellings, product names, etc. */
  aliases?: string[];
}

export interface Project {
  id: string;
  name: string;
  brand: Brand;
  competitors: Brand[];
  /** ISO country code, e.g. "US". Multi-country is supported from day one. */
  country: string;
  language: string;
  keywords: string[];
  prompts: string[];
}

/** One raw answer from an AI engine for one prompt run. */
export interface AiAnswer {
  engine: AiEngine;
  prompt: string;
  text: string;
  /** URLs the engine cited as sources, in order. */
  citations: string[];
  fetchedAt: string;
}

export interface RankResult {
  keyword: string;
  device: Device;
  /** 1-based organic position of the brand's domain, or null if not in the top 100. */
  position: number | null;
  previousPosition: number | null;
  url: string | null;
  /** Monthly search volume when known. */
  volume: number | null;
  hasAiOverview: boolean;
  checkedAt: string;
}

export interface BotHit {
  userAgent: string;
  path: string;
  referrer?: string | null;
  at: string;
}
