import type { AiAnswer, AiEngine } from "@/lib/domain/types";
import type { AiEngineProvider, AiQuery } from "./types";
import { LOCATION_NAMES } from "./dataforseo";

/**
 * Live AI engine runners. Each one calls the engine's public API with web search
 * switched on, so answers and citations are close to what users see in the apps.
 * Model names are configurable because providers rename models often.
 */

const OPENAI_MODEL = () => process.env.OPENAI_MODEL || "gpt-6.2-astra";
const GEMINI_MODEL = () => process.env.GEMINI_MODEL || "gemini-3.8-flash";
const PERPLEXITY_EFFORT = () => process.env.PERPLEXITY_EFFORT || "fast";

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`${new URL(url).host} HTTP ${res.status}: ${detail}`);
  }
  return res.json();
}

// ---------- OpenAI (ChatGPT): Responses API + web_search tool ----------

interface OpenAiOutputItem {
  type: string;
  content?: { type: string; text?: string; annotations?: { type: string; url?: string }[] }[];
}

export function parseOpenAiResponse(json: unknown): { text: string; citations: string[] } {
  const output = ((json as { output?: OpenAiOutputItem[] }).output ?? []).filter((o) => o.type === "message");
  const parts = output.flatMap((o) => o.content ?? []).filter((c) => c.type === "output_text");
  const citations = parts.flatMap((p) => p.annotations ?? []).filter((a) => a.type === "url_citation" && a.url).map((a) => a.url!);
  return { text: parts.map((p) => p.text ?? "").join(""), citations: [...new Set(citations)] };
}

async function askOpenAi(prompt: string, country: string, apiKey: string) {
  const json = await postJson(
    "https://api.openai.com/v1/responses",
    { Authorization: `Bearer ${apiKey}` },
    {
      model: OPENAI_MODEL(),
      tools: [{ type: "web_search", user_location: { type: "approximate", country } }],
      input: prompt,
    },
  );
  return parseOpenAiResponse(json);
}

// ---------- Google Gemini: generateContent + google_search grounding ----------

interface GeminiResponse {
  candidates?: {
    content?: { parts?: { text?: string }[] };
    groundingMetadata?: { groundingChunks?: { web?: { uri?: string; title?: string } }[] };
  }[];
}

/**
 * Gemini's grounding URIs are Google redirect links; the chunk title carries the
 * source domain, so we cite that domain instead of the redirect.
 */
export function parseGeminiResponse(json: unknown): { text: string; citations: string[] } {
  const c = (json as GeminiResponse).candidates?.[0];
  const text = (c?.content?.parts ?? []).map((p) => p.text ?? "").join("");
  const citations = (c?.groundingMetadata?.groundingChunks ?? [])
    .map((g) => g.web)
    .map((w) => {
      if (!w) return null;
      if (w.title && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(w.title)) return `https://${w.title.toLowerCase()}/`;
      if (w.uri && !w.uri.includes("vertexaisearch.cloud.google.com")) return w.uri;
      return null;
    })
    .filter((u): u is string => u !== null);
  return { text, citations: [...new Set(citations)] };
}

async function askGemini(prompt: string, apiKey: string) {
  const json = await postJson(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL())}:generateContent`,
    { "x-goog-api-key": apiKey },
    { contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }] },
  );
  return parseGeminiResponse(json);
}

// ---------- Perplexity: Agent API + web_search tool ----------

interface PerplexityResponse {
  output?: {
    type: string;
    results?: { id?: number; url?: string }[];
    content?: { type: string; text?: string }[];
  }[];
}

export function parsePerplexityResponse(json: unknown): { text: string; citations: string[] } {
  const output = (json as PerplexityResponse).output ?? [];
  const text = output
    .filter((o) => o.type === "message")
    .flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text")
    .map((c) => c.text ?? "")
    .join("");
  const results = output.filter((o) => o.type === "search_results").flatMap((o) => o.results ?? []);
  // Prefer the results the answer actually cites with [n] markers; fall back to all results.
  const cited = new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
  const chosen = cited.size ? results.filter((r) => r.id !== undefined && cited.has(r.id)) : results;
  return { text, citations: [...new Set(chosen.map((r) => r.url).filter((u): u is string => Boolean(u)))] };
}

async function askPerplexity(prompt: string, apiKey: string) {
  const json = await postJson(
    "https://api.perplexity.ai/v1/agent",
    { Authorization: `Bearer ${apiKey}` },
    { effort: PERPLEXITY_EFFORT(), input: prompt, tools: [{ type: "web_search" }] },
  );
  return parsePerplexityResponse(json);
}

// ---------- Google AI Overviews: DataForSEO SERP (ai_overview item) ----------

/** Collect text and reference URLs from a DataForSEO `ai_overview` SERP item, whatever its nesting. */
export function parseAiOverviewItems(items: unknown[]): { text: string; citations: string[] } {
  const texts: string[] = [];
  const urls: string[] = [];
  const walk = (node: unknown, inReferences: boolean) => {
    if (Array.isArray(node)) return node.forEach((n) => walk(n, inReferences));
    if (!node || typeof node !== "object") return;
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      if ((k === "text" || k === "markdown") && typeof v === "string" && !inReferences) texts.push(v);
      else if (k === "url" && typeof v === "string" && inReferences) urls.push(v);
      else if (typeof v === "object") walk(v, inReferences || k === "references");
    }
  };
  walk(items.filter((i) => (i as { type?: string })?.type === "ai_overview"), false);
  return { text: texts.join("\n"), citations: [...new Set(urls)] };
}

async function askAiOverview(prompt: string, country: string, login: string, password: string) {
  const json = (await postJson(
    "https://api.dataforseo.com/v3/serp/google/organic/live/advanced",
    { Authorization: `Basic ${Buffer.from(`${login}:${password}`).toString("base64")}` },
    [{ keyword: prompt, location_name: LOCATION_NAMES[country.toUpperCase()] ?? LOCATION_NAMES.US, language_code: "en", device: "desktop" }],
  )) as { tasks?: { status_code: number; status_message: string; result?: { items?: unknown[] }[] }[] };
  const task = json.tasks?.[0];
  if (!task || task.status_code !== 20000) throw new Error(`DataForSEO task failed: ${task?.status_message}`);
  return parseAiOverviewItems(task.result?.[0]?.items ?? []);
}

// ---------- Router ----------

export function liveEngines(): AiEngine[] {
  const e: AiEngine[] = [];
  if (process.env.OPENAI_API_KEY) e.push("chatgpt");
  if (process.env.GEMINI_API_KEY) e.push("gemini");
  if (process.env.PERPLEXITY_API_KEY) e.push("perplexity");
  if (process.env.DATAFORSEO_LOGIN && process.env.DATAFORSEO_PASSWORD) e.push("google_ai_overview");
  return e;
}

/** Uses the live runner for engines that have credentials, and `fallback` for the rest. */
export class LiveAiEngineProvider implements AiEngineProvider {
  readonly name = "live";

  constructor(private readonly fallback: AiEngineProvider) {}

  async ask(q: AiQuery): Promise<AiAnswer> {
    const env = process.env;
    let result: { text: string; citations: string[] } | null = null;
    if (q.engine === "chatgpt" && env.OPENAI_API_KEY) result = await askOpenAi(q.prompt, q.country, env.OPENAI_API_KEY);
    else if (q.engine === "gemini" && env.GEMINI_API_KEY) result = await askGemini(q.prompt, env.GEMINI_API_KEY);
    else if (q.engine === "perplexity" && env.PERPLEXITY_API_KEY) result = await askPerplexity(q.prompt, env.PERPLEXITY_API_KEY);
    else if (q.engine === "google_ai_overview" && env.DATAFORSEO_LOGIN && env.DATAFORSEO_PASSWORD) {
      result = await askAiOverview(q.prompt, q.country, env.DATAFORSEO_LOGIN, env.DATAFORSEO_PASSWORD);
    }
    if (!result) return this.fallback.ask(q);
    return { engine: q.engine, prompt: q.prompt, text: result.text, citations: result.citations, fetchedAt: new Date().toISOString() };
  }
}
