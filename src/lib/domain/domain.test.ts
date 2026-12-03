import { describe, expect, it } from "vitest";
import type { AiAnswer, Brand, RankResult } from "./types";
import { aggregate, analyzeAnswer, citedSourceGaps, firstMentionIndex, hostOf } from "./visibility";
import { classifyReferrer, classifyUserAgent, summarizeHits } from "./bots";
import { combinedScore, ctrForPosition, searchVisibility } from "./scoring";
import { weeklyActions } from "./actions";
import { parseSerpItems } from "@/lib/providers/dataforseo";

const brand: Brand = { name: "Acme", domain: "acme.com", aliases: ["Acme Inc"] };
const rival: Brand = { name: "Globex", domain: "globex.com" };

function answer(text: string, citations: string[] = []): AiAnswer {
  return { engine: "chatgpt", prompt: "p", text, citations, fetchedAt: "2026-12-03T00:00:00Z" };
}

describe("hostOf", () => {
  it("normalises URLs and bare domains", () => {
    expect(hostOf("https://www.Acme.com/x?y=1")).toBe("acme.com");
    expect(hostOf("acme.com")).toBe("acme.com");
    expect(hostOf("")).toBeNull();
  });
});

describe("firstMentionIndex", () => {
  it("matches whole words only, case-insensitively", () => {
    expect(firstMentionIndex("Try ACME today", brand)).toBe(4);
    expect(firstMentionIndex("Acmeville is a town", brand)).toBe(-1);
    expect(firstMentionIndex("see acme.com for more", brand)).toBe(4);
  });
});

describe("analyzeAnswer", () => {
  it("ranks brands by first mention and detects citations", () => {
    const a = analyzeAnswer(answer("1. Globex\n2. Acme", ["https://acme.com/pricing", "https://g2.com/x"]), brand, [rival]);
    expect(a.mentioned).toEqual(["Globex", "Acme"]);
    expect(a.brandPosition).toBe(2);
    expect(a.brandMentioned).toBe(true);
    expect(a.brandCited).toBe(true);
    expect(a.citedHosts).toEqual(["acme.com", "g2.com"]);
  });

  it("counts a cited-only brand after all text mentions", () => {
    const a = analyzeAnswer(answer("Globex is great", ["https://www.acme.com/"]), brand, [rival]);
    expect(a.mentioned).toEqual(["Globex", "Acme"]);
    expect(a.brandMentioned).toBe(false);
    expect(a.brandCited).toBe(true);
  });
});

describe("aggregate", () => {
  it("averages across runs", () => {
    const runs = [
      analyzeAnswer(answer("Acme and Globex"), brand, [rival]),
      analyzeAnswer(answer("Globex only"), brand, [rival]),
      analyzeAnswer(answer("Globex, then Acme", ["https://acme.com"]), brand, [rival]),
      analyzeAnswer(answer("nothing relevant"), brand, [rival]),
    ];
    const s = aggregate(runs, "Acme");
    expect(s.runs).toBe(4);
    expect(s.mentionRate).toBe(0.5);
    expect(s.avgPosition).toBe(1.5);
    expect(s.citationRate).toBe(0.25);
    expect(s.shareOfVoice).toBeCloseTo(2 / 5);
  });

  it("handles no runs", () => {
    expect(aggregate([], "Acme").mentionRate).toBe(0);
  });
});

describe("citedSourceGaps", () => {
  it("lists third-party hosts cited when a competitor is recommended but the brand is not", () => {
    const runs = [
      analyzeAnswer(answer("Globex", ["https://g2.com/a", "https://globex.com"]), brand, [rival]),
      analyzeAnswer(answer("Globex", ["https://www.g2.com/b", "https://reddit.com/r"]), brand, [rival]),
      analyzeAnswer(answer("Acme and Globex", ["https://forbes.com/x"]), brand, [rival]),
    ];
    expect(citedSourceGaps(runs, brand, [rival])).toEqual([
      { host: "g2.com", count: 2, competitors: ["Globex"] },
      { host: "reddit.com", count: 1, competitors: ["Globex"] },
    ]);
  });
});

describe("bots", () => {
  it("classifies AI crawlers and AI referrers", () => {
    expect(classifyUserAgent("Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)")?.owner).toBe("OpenAI");
    expect(classifyUserAgent("Mozilla/5.0 Chrome/120")).toBeNull();
    expect(classifyReferrer("https://chatgpt.com/")).toBe("ChatGPT");
    expect(classifyReferrer("https://www.perplexity.ai/search?q=x")).toBe("Perplexity");
    expect(classifyReferrer("https://google.com")).toBeNull();
  });

  it("summarises crawls and referrals separately", () => {
    const s = summarizeHits([
      { userAgent: "ClaudeBot/1.0", path: "/a", at: "" },
      { userAgent: "ClaudeBot/1.0", path: "/b", at: "" },
      { userAgent: "Mozilla", path: "/a", referrer: "https://claude.ai/chat", at: "" },
      { userAgent: "Mozilla", path: "/a", referrer: "https://news.ycombinator.com", at: "" },
    ]);
    expect(s.totalCrawls).toBe(2);
    expect(s.crawlsByBot[0]).toMatchObject({ token: "ClaudeBot", hits: 2 });
    expect(s.referralsByEngine).toEqual([{ engine: "Claude", visits: 1 }]);
  });
});

function rank(keyword: string, position: number | null, previousPosition: number | null = null, volume = 1000): RankResult {
  return { keyword, device: "desktop", position, previousPosition, url: null, volume, hasAiOverview: false, checkedAt: "" };
}

describe("scoring", () => {
  it("weights clicks by position and volume", () => {
    expect(ctrForPosition(1)).toBe(0.28);
    expect(ctrForPosition(null)).toBe(0);
    expect(searchVisibility([rank("a", 1)])).toBe(1);
    expect(searchVisibility([rank("a", 1), rank("b", null)])).toBe(0.5);
    const stats = { runs: 1, mentionRate: 1, avgPosition: 1, citationRate: 1, shareOfVoice: 1 };
    expect(combinedScore([rank("a", 1)], stats)).toBe(100);
  });
});

describe("weeklyActions", () => {
  it("puts source gaps and drops first, and caps the list", () => {
    const actions = weeklyActions({
      ranks: [rank("drop", 9, 3), rank("near", 5, 5, 5000)],
      byEngine: { gemini: { runs: 3, mentionRate: 0, avgPosition: null, citationRate: 0, shareOfVoice: 0 } },
      gaps: [{ host: "g2.com", count: 4, competitors: ["Globex"] }],
    }, 3);
    expect(actions).toHaveLength(3);
    expect(actions[0].kind).toBe("source_gap");
    expect(actions.map((a) => a.kind)).toContain("rank_drop");
  });
});

describe("parseSerpItems", () => {
  it("finds the first organic result for the domain", () => {
    const r = parseSerpItems(
      [
        { type: "ai_overview" },
        { type: "organic", rank_group: 1, domain: "globex.com", url: "https://globex.com" },
        { type: "organic", rank_group: 2, domain: "www.acme.com", url: "https://www.acme.com/p" },
      ],
      "acme.com",
    );
    expect(r).toEqual({ position: 2, url: "https://www.acme.com/p", hasAiOverview: true });
  });
});
