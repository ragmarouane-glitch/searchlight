import type { CountryRow, DomainMetrics, ReferringDomain, TrafficPoint } from "@/lib/domain/overview";
import { change } from "@/lib/domain/overview";
import type { DomainQuery, SeoMetricsProvider } from "../types";
import { seededRandom, shuffle } from "./rng";

/** Markets shown in the country breakdown. */
export const MARKETS = [
  { code: "US", name: "United States", weight: 1 },
  { code: "GB", name: "United Kingdom", weight: 0.35 },
  { code: "CA", name: "Canada", weight: 0.25 },
  { code: "AU", name: "Australia", weight: 0.2 },
  { code: "DE", name: "Germany", weight: 0.22 },
  { code: "FR", name: "France", weight: 0.2 },
  { code: "ES", name: "Spain", weight: 0.15 },
  { code: "IN", name: "India", weight: 0.3 },
  { code: "BR", name: "Brazil", weight: 0.14 },
  { code: "MA", name: "Morocco", weight: 0.05 },
  { code: "AE", name: "United Arab Emirates", weight: 0.06 },
] as const;

const HISTORY_MONTHS = 36;

function monthStart(offsetFromNow: number): string {
  const d = new Date();
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offsetFromNow, 1));
  return m.toISOString().slice(0, 10);
}

/** Overall size of a domain, shared with the mock SERP provider so the numbers agree. */
function strengthOf(domain: string): number {
  return 0.3 + seededRandom(`strength|${domain}`)() * 0.7;
}

interface Shape {
  worldwideOrganic: number;
  paidRatio: number;
  growth: number;
  authority: number;
  referringDomains: number;
  linksPerDomain: number;
  shares: Map<string, number>;
}

function shapeOf(domain: string, homeCountry: string): Shape {
  const s = strengthOf(domain);
  const r = seededRandom(`seo|${domain}`);
  const worldwideOrganic = Math.round(1500 + s * s * 160_000 * (0.4 + r()));
  const paidRatio = r() < 0.35 ? 0 : 0.03 + r() * 0.12;
  const growth = -0.01 + r() * 0.05;
  const authority = Math.min(95, Math.round(12 + s * 58 + r() * 10));
  const referringDomains = Math.round(40 + s * s * 3800 * (0.5 + r()));
  const linksPerDomain = 6 + r() * 24;

  // The home market gets most of the traffic; the rest is spread by market size.
  const weights = MARKETS.map((m) => {
    const w = m.code === homeCountry ? 0 : m.weight * (0.3 + r());
    return [m.code, w] as const;
  });
  const homeShare = MARKETS.some((m) => m.code === homeCountry) ? 0.45 + r() * 0.25 : 0;
  const rest = weights.reduce((a, [, w]) => a + w, 0);
  const shares = new Map<string, number>();
  for (const [code, w] of weights) shares.set(code, code === homeCountry ? homeShare : (w / rest) * (1 - homeShare));
  return { worldwideOrganic, paidRatio, growth, authority, referringDomains, linksPerDomain, shares };
}

function deviceFactor(domain: string, device: DomainQuery["device"]): number {
  return device === "mobile" ? 1.1 + seededRandom(`mobile|${domain}`)() * 0.3 : 1;
}

export class MockSeoMetricsProvider implements SeoMetricsProvider {
  readonly name = "mock";

  async getDomainMetrics(q: DomainQuery): Promise<DomainMetrics> {
    const shape = shapeOf(q.domain, q.homeCountry);
    const share = q.scope === "WW" ? 1 : (shape.shares.get(q.scope) ?? 0.004);
    const current = shape.worldwideOrganic * share * deviceFactor(q.domain, q.device);
    const r = seededRandom(`seo|${q.domain}|${q.scope}|${q.device}`);

    const history: TrafficPoint[] = [];
    for (let i = 0; i < HISTORY_MONTHS; i++) {
      const monthsAgo = HISTORY_MONTHS - 1 - i;
      const trend = Math.pow(1 + shape.growth, -monthsAgo);
      const season = 1 + 0.08 * Math.sin(((i + 2) / 12) * Math.PI * 2);
      const noise = monthsAgo === 0 ? 1 : 0.9 + r() * 0.2;
      const organic = Math.round(current * trend * season * noise);
      const paidNoise = 0.7 + r() * 0.6;
      history.push({ month: monthStart(-monthsAgo), organic, paid: Math.round(organic * shape.paidRatio * paidNoise) });
    }
    const last = history[history.length - 1];
    const prev = history[history.length - 2];

    const organicKeywords = Math.max(5, Math.round(last.organic / (2.5 + r() * 5)));
    const b = {
      top3: 0.05 + r() * 0.05,
      top10: 0.11 + r() * 0.07,
      top20: 0.13 + r() * 0.05,
      top50: 0.26 + r() * 0.08,
    };
    const top3 = Math.round(organicKeywords * b.top3);
    const top10 = Math.round(organicKeywords * b.top10);
    const top20 = Math.round(organicKeywords * b.top20);
    const top50 = Math.round(organicKeywords * b.top50);
    const top100 = Math.max(0, organicKeywords - top3 - top10 - top20 - top50);

    // Backlinks belong to the whole domain, so they are the same in every country view.
    const referringDomains = shape.referringDomains;

    return {
      authority: shape.authority,
      organicTraffic: last.organic,
      organicTrafficChange: change(last.organic, prev.organic),
      paidTraffic: last.paid,
      paidTrafficChange: change(last.paid, prev.paid),
      organicKeywords,
      organicKeywordsChange: -0.04 + r() * 0.14,
      paidKeywords: shape.paidRatio ? Math.round(organicKeywords * shape.paidRatio * 0.4) : 0,
      paidKeywordsChange: shape.paidRatio ? -0.1 + r() * 0.25 : 0,
      referringDomains,
      referringDomainsChange: -0.02 + r() * 0.08,
      backlinks: Math.round(referringDomains * shape.linksPerDomain),
      backlinksChange: -0.03 + r() * 0.1,
      history,
      positions: {
        top3,
        top10,
        top20,
        top50,
        top100,
        aiOverview: Math.round(organicKeywords * (0.05 + r() * 0.08)),
        serpFeatures: Math.round(organicKeywords * (0.08 + r() * 0.08)),
      },
    };
  }

  async getCountryBreakdown(q: Omit<DomainQuery, "scope">) {
    const shape = shapeOf(q.domain, q.homeCountry);
    const factor = deviceFactor(q.domain, q.device);
    const rows: Omit<CountryRow, "aiVisibility" | "aiMentions" | "measured">[] = MARKETS.map((m) => {
      const share = shape.shares.get(m.code) ?? 0;
      const traffic = Math.round(shape.worldwideOrganic * share * factor);
      return {
        country: m.code,
        name: m.name,
        organicTraffic: traffic,
        trafficShare: share,
        organicKeywords: Math.max(1, Math.round(traffic / 4.5)),
      };
    });
    return rows.sort((a, b) => b.organicTraffic - a.organicTraffic);
  }

  async getReferringDomains(domain: string, limit: number): Promise<ReferringDomain[]> {
    const r = seededRandom(`refdomains|${domain}`);
    const pool = shuffle(r, REFERRING_POOL);
    return pool
      .slice(0, limit)
      .map((d) => ({
        domain: d,
        authority: Math.round(20 + r() * 75),
        backlinks: 1 + Math.floor(r() * r() * 60),
        firstSeen: monthStart(-Math.floor(r() * 30)),
      }))
      .sort((a, b) => b.authority - a.authority);
  }
}

const REFERRING_POOL = [
  "medium.com", "reddit.com", "producthunt.com", "g2.com", "capterra.com", "forbes.com",
  "techradar.com", "zapier.com", "hubspot.com", "github.com", "dev.to", "substack.com",
  "yelp.com", "tripadvisor.com", "businessinsider.com", "entrepreneur.com", "inc.com",
  "trustpilot.com", "wordpress.org", "quora.com", "linkedin.com", "crunchbase.com",
];

/** Estimated AI visibility in a market where no prompts are tracked yet (mock only). */
export function mockAiVisibility(
  domain: string,
  country: string,
  base: number,
  /** Answers checked in the home market, scaled by this market's size relative to it. */
  answers: number,
): { visibility: number; mentions: number } {
  const r = seededRandom(`ai-country|${domain}|${country}`);
  const visibility = Math.max(0, Math.min(1, base * (0.4 + r() * 0.9)));
  return { visibility, mentions: Math.round(visibility * answers) };
}
