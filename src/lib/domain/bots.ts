import type { BotHit } from "./types";
import { hostOf, hostMatches } from "./visibility";

export type BotPurpose = "training" | "search" | "user";

export interface AiBot {
  /** Token that appears in the User-Agent header. */
  token: string;
  owner: string;
  purpose: BotPurpose;
}

/**
 * Crawlers that identify themselves in the User-Agent header.
 * Note: Google-Extended and Applebot-Extended are robots.txt controls, not crawlers,
 * so they never appear in logs and are deliberately not listed.
 */
export const AI_BOTS: AiBot[] = [
  { token: "GPTBot", owner: "OpenAI", purpose: "training" },
  { token: "OAI-SearchBot", owner: "OpenAI", purpose: "search" },
  { token: "ChatGPT-User", owner: "OpenAI", purpose: "user" },
  { token: "ClaudeBot", owner: "Anthropic", purpose: "training" },
  { token: "Claude-SearchBot", owner: "Anthropic", purpose: "search" },
  { token: "Claude-User", owner: "Anthropic", purpose: "user" },
  { token: "PerplexityBot", owner: "Perplexity", purpose: "search" },
  { token: "Perplexity-User", owner: "Perplexity", purpose: "user" },
  { token: "CCBot", owner: "Common Crawl", purpose: "training" },
  { token: "Amazonbot", owner: "Amazon", purpose: "search" },
  { token: "meta-externalagent", owner: "Meta", purpose: "training" },
  { token: "Bytespider", owner: "ByteDance", purpose: "training" },
  { token: "DuckAssistBot", owner: "DuckDuckGo", purpose: "user" },
  { token: "MistralAI-User", owner: "Mistral", purpose: "user" },
];

export function classifyUserAgent(userAgent: string): AiBot | null {
  const ua = userAgent.toLowerCase();
  return AI_BOTS.find((b) => ua.includes(b.token.toLowerCase())) ?? null;
}

export const AI_REFERRERS: { domain: string; engine: string }[] = [
  { domain: "chatgpt.com", engine: "ChatGPT" },
  { domain: "chat.openai.com", engine: "ChatGPT" },
  { domain: "perplexity.ai", engine: "Perplexity" },
  { domain: "gemini.google.com", engine: "Gemini" },
  { domain: "copilot.microsoft.com", engine: "Copilot" },
  { domain: "claude.ai", engine: "Claude" },
];

export function classifyReferrer(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  const host = hostOf(referrer);
  if (!host) return null;
  return AI_REFERRERS.find((r) => hostMatches(host, r.domain))?.engine ?? null;
}

export interface BotSummary {
  crawlsByBot: { token: string; owner: string; purpose: BotPurpose; hits: number }[];
  referralsByEngine: { engine: string; visits: number }[];
  topCrawledPaths: { path: string; hits: number }[];
  totalCrawls: number;
  totalReferrals: number;
}

export function summarizeHits(hits: BotHit[]): BotSummary {
  const byBot = new Map<string, { bot: AiBot; hits: number }>();
  const byEngine = new Map<string, number>();
  const byPath = new Map<string, number>();

  for (const h of hits) {
    const bot = classifyUserAgent(h.userAgent);
    if (bot) {
      const e = byBot.get(bot.token) ?? { bot, hits: 0 };
      e.hits += 1;
      byBot.set(bot.token, e);
      byPath.set(h.path, (byPath.get(h.path) ?? 0) + 1);
      continue;
    }
    const engine = classifyReferrer(h.referrer);
    if (engine) byEngine.set(engine, (byEngine.get(engine) ?? 0) + 1);
  }

  const crawlsByBot = [...byBot.values()]
    .map(({ bot, hits: n }) => ({ token: bot.token, owner: bot.owner, purpose: bot.purpose, hits: n }))
    .sort((a, b) => b.hits - a.hits);
  const referralsByEngine = [...byEngine.entries()]
    .map(([engine, visits]) => ({ engine, visits }))
    .sort((a, b) => b.visits - a.visits);
  const topCrawledPaths = [...byPath.entries()]
    .map(([path, n]) => ({ path, hits: n }))
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 10);

  return {
    crawlsByBot,
    referralsByEngine,
    topCrawledPaths,
    totalCrawls: crawlsByBot.reduce((s, b) => s + b.hits, 0),
    totalReferrals: referralsByEngine.reduce((s, r) => s + r.visits, 0),
  };
}
