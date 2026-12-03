import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LiveAiEngineProvider,
  parseAiOverviewItems,
  parseGeminiResponse,
  parseOpenAiResponse,
  parsePerplexityResponse,
} from "./ai-live";
import { MockAiEngineProvider } from "./mock";
import { rateLimit } from "@/lib/rate-limit";

describe("response parsers", () => {
  it("reads OpenAI Responses output text and url citations", () => {
    const r = parseOpenAiResponse({
      output: [
        { type: "web_search_call", action: { type: "search" } },
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: "Acme is a good pick.",
              annotations: [
                { type: "url_citation", url: "https://g2.com/acme" },
                { type: "url_citation", url: "https://g2.com/acme" },
              ],
            },
          ],
        },
      ],
    });
    expect(r).toEqual({ text: "Acme is a good pick.", citations: ["https://g2.com/acme"] });
  });

  it("uses the source domain for Gemini redirect links", () => {
    const r = parseGeminiResponse({
      candidates: [
        {
          content: { parts: [{ text: "Try " }, { text: "Acme." }] },
          groundingMetadata: {
            groundingChunks: [
              { web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc", title: "g2.com" } },
              { web: { uri: "https://vertexaisearch.cloud.google.com/grounding-api-redirect/def", title: "Some Article Title" } },
            ],
          },
        },
      ],
    });
    expect(r).toEqual({ text: "Try Acme.", citations: ["https://g2.com/"] });
  });

  it("keeps only Perplexity results cited with [n] markers", () => {
    const r = parsePerplexityResponse({
      output: [
        { type: "search_results", results: [{ id: 1, url: "https://a.com" }, { id: 2, url: "https://b.com" }] },
        { type: "message", content: [{ type: "output_text", text: "Acme [2] is popular." }] },
      ],
    });
    expect(r).toEqual({ text: "Acme [2] is popular.", citations: ["https://b.com"] });
  });

  it("collects AI Overview text and reference URLs", () => {
    const r = parseAiOverviewItems([
      { type: "organic", text: "ignore me", url: "https://x.com" },
      {
        type: "ai_overview",
        items: [{ type: "ai_overview_element", text: "Acme and Globex are popular.", references: [{ url: "https://g2.com/x", text: "G2" }] }],
      },
    ]);
    expect(r).toEqual({ text: "Acme and Globex are popular.", citations: ["https://g2.com/x"] });
  });
});

describe("LiveAiEngineProvider", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("calls OpenAI when its key is set and falls back to mock for other engines", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    vi.stubEnv("GEMINI_API_KEY", "");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ output: [{ type: "message", content: [{ type: "output_text", text: "Live answer", annotations: [] }] }] })),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new LiveAiEngineProvider(new MockAiEngineProvider([{ name: "Acme", domain: "acme.com" }]));
    const live = await provider.ask({ engine: "chatgpt", prompt: "best crm", country: "US", run: 0 });
    expect(live.text).toBe("Live answer");
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.openai.com/v1/responses");

    const mock = await provider.ask({ engine: "gemini", prompt: "best crm", country: "US", run: 0 });
    expect(mock.text).toContain("best crm");
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("surfaces API errors", async () => {
    vi.stubEnv("OPENAI_API_KEY", "bad");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 401 })));
    const provider = new LiveAiEngineProvider(new MockAiEngineProvider([]));
    await expect(provider.ask({ engine: "chatgpt", prompt: "x", country: "US", run: 0 })).rejects.toThrow(/HTTP 401/);
  });
});

describe("rateLimit", () => {
  it("allows up to the limit per window", () => {
    const key = `test-${Math.random()}`;
    expect(rateLimit(key, 2, 1000, 0)).toBe(true);
    expect(rateLimit(key, 2, 1000, 10)).toBe(true);
    expect(rateLimit(key, 2, 1000, 20)).toBe(false);
    expect(rateLimit(key, 2, 1000, 1500)).toBe(true);
  });
});
