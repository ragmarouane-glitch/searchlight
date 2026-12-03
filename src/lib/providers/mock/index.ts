import type { AiAnswer, Brand } from "@/lib/domain/types";
import type { AiEngineProvider, AiQuery, RankLookup, RankQuery, SerpProvider } from "../types";
import { pick, seededRandom, shuffle } from "./rng";

const THIRD_PARTY_SOURCES = [
  "https://www.g2.com/categories/example",
  "https://www.reddit.com/r/marketing/comments/example",
  "https://www.capterra.com/example-software/",
  "https://en.wikipedia.org/wiki/Example",
  "https://www.forbes.com/advisor/example/",
  "https://www.techradar.com/best/example",
  "https://www.trustpilot.com/review/example.com",
  "https://www.youtube.com/watch?v=example",
];

/** Mock SERP data: stable per keyword + domain, with some week-over-week movement. */
export class MockSerpProvider implements SerpProvider {
  readonly name = "mock";

  async checkRank(q: RankQuery): Promise<RankLookup> {
    const rand = seededRandom(`${q.domain}|${q.keyword}|${q.country}|${q.device}`);
    // Each demo domain gets its own overall strength, so demo clients look different.
    const strength = 0.3 + seededRandom(`strength|${q.domain}`)() * 0.7;
    const roll = rand();
    const position = roll < 0.12 ? null : Math.max(1, Math.round(1 + rand() * rand() * 40 * (1.3 - strength)));
    const slug = q.keyword.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return {
      position,
      url: position === null ? null : `https://${q.domain}/${slug}`,
      hasAiOverview: rand() < 0.45,
    };
  }
}

/**
 * Mock AI engine: writes a short answer that lists some of the known brands
 * and cites a mix of brand and third-party URLs.
 */
export class MockAiEngineProvider implements AiEngineProvider {
  readonly name = "mock";

  constructor(private readonly brands: Brand[]) {}

  async ask(q: AiQuery): Promise<AiAnswer> {
    const rand = seededRandom(`${q.engine}|${q.prompt}|${q.country}|${q.run}`);
    const [client, ...others] = this.brands.length ? this.brands : [{ name: "Example Co", domain: "example.com" }];
    // Each engine/prompt pair gets its own stable chance of naming the client (15% to 75%),
    // so the demo shows realistic gaps instead of the client winning everywhere.
    const clientChance = 0.1 + seededRandom(`${client.domain}|${q.engine}|${q.prompt}|chance`)() * 0.75;
    const rivals = shuffle(rand, others).slice(0, Math.min(others.length, 1 + Math.floor(rand() * 3)));
    const chosen = rand() < clientChance ? shuffle(rand, [client, ...rivals]) : rivals;
    if (chosen.length === 0) chosen.push(client);

    const lines = chosen.map((b, i) => `${i + 1}. ${b.name} – ${pick(rand, DESCRIPTIONS)}`);
    const text = `Here are some good options for "${q.prompt}":\n\n${lines.join("\n")}\n\nThe right choice depends on your budget and team size.`;

    const citations: string[] = [];
    for (const b of chosen) if (rand() < 0.5) citations.push(`https://${b.domain}/`);
    for (const src of shuffle(rand, THIRD_PARTY_SOURCES).slice(0, 1 + Math.floor(rand() * 3))) {
      citations.push(src);
    }

    return { engine: q.engine, prompt: q.prompt, text, citations, fetchedAt: new Date().toISOString() };
  }
}

const DESCRIPTIONS = [
  "known for its ease of use and fair pricing.",
  "a strong choice for growing teams.",
  "popular with agencies for its reporting.",
  "offers the most features, at a higher price.",
  "praised in reviews for customer support.",
];
