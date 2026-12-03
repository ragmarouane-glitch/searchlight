import type { Brand } from "@/lib/domain/types";
import { DataForSeoSerpProvider } from "./dataforseo";
import { MockAiEngineProvider, MockSerpProvider } from "./mock";
import type { AiEngineProvider, SerpProvider } from "./types";

/**
 * Real providers are used only when their credentials are set; everything else
 * falls back to deterministic mock data so the app runs with no accounts at all.
 */
export function getSerpProvider(): SerpProvider {
  const login = process.env.DATAFORSEO_LOGIN;
  const password = process.env.DATAFORSEO_PASSWORD;
  if (login && password) return new DataForSeoSerpProvider(login, password);
  return new MockSerpProvider();
}

/**
 * AI engines stay on mock data for now. Live runners (OpenAI, Gemini, Perplexity,
 * DataForSEO AI Overview) are the next step once API keys exist.
 */
export function getAiEngineProvider(knownBrands: Brand[]): AiEngineProvider {
  return new MockAiEngineProvider(knownBrands);
}

export function dataMode(): "live" | "mock" {
  return process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD ? "live" : "mock";
}
