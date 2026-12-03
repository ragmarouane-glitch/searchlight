import type { Brand } from "@/lib/domain/types";
import { AI_ENGINES } from "@/lib/domain/types";
import { LiveAiEngineProvider, liveEngines } from "./ai-live";
import { DataForSeoSerpProvider } from "./dataforseo";
import { MockAiEngineProvider, MockSerpProvider } from "./mock";
import type { AiEngineProvider, SeoMetricsProvider, SerpProvider } from "./types";
import { MockSeoMetricsProvider } from "./mock/seo";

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

/** Live runner per engine where an API key exists; mock answers for the others. */
export function getAiEngineProvider(knownBrands: Brand[]): AiEngineProvider {
  const mock = new MockAiEngineProvider(knownBrands);
  return liveEngines().length ? new LiveAiEngineProvider(mock) : mock;
}

/** "live" when every data source is connected, "mock" when none is, "partial" otherwise. */
export function dataMode(): "live" | "mock" | "partial" {
  const serp = Boolean(process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD);
  const engines = liveEngines().length;
  if (serp && engines === AI_ENGINES.length) return "live";
  if (!serp && engines === 0) return "mock";
  return "partial";
}

/**
 * Domain metrics (authority, traffic, keywords, backlinks). Mock until the DataForSEO
 * Labs and Backlinks APIs are wired in; those use the same DATAFORSEO_* credentials.
 */
export function getSeoMetricsProvider(): SeoMetricsProvider {
  return new MockSeoMetricsProvider();
}
