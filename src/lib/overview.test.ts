import { describe, expect, it } from "vitest";
import { compact, rankedKeywords } from "@/lib/domain/overview";
import { brandLeaderboard, topCitedSources, type AnswerAnalysis } from "@/lib/domain/visibility";
import { MockSeoMetricsProvider } from "@/lib/providers/mock/seo";
import { parseFilters } from "@/components/workspace/load";
import type { Project } from "@/lib/domain/types";

const seo = new MockSeoMetricsProvider();
const q = { domain: "brightdesk.com", device: "desktop" as const, homeCountry: "US" };

describe("mock SEO metrics", () => {
  it("is stable between calls", async () => {
    const a = await seo.getDomainMetrics({ ...q, scope: "WW" });
    const b = await seo.getDomainMetrics({ ...q, scope: "WW" });
    expect(a).toEqual(b);
  });

  it("gives a country less traffic than worldwide, and the home market the most", async () => {
    const ww = await seo.getDomainMetrics({ ...q, scope: "WW" });
    const us = await seo.getDomainMetrics({ ...q, scope: "US" });
    expect(us.organicTraffic).toBeLessThan(ww.organicTraffic);
    const rows = await seo.getCountryBreakdown(q);
    expect(rows[0].country).toBe("US");
    expect(rows.reduce((s, r) => s + r.trafficShare, 0)).toBeCloseTo(1, 5);
  });

  it("has 36 months of history ending at the current traffic and buckets that add up", async () => {
    const m = await seo.getDomainMetrics({ ...q, scope: "WW" });
    expect(m.history).toHaveLength(36);
    expect(m.history.at(-1)!.organic).toBe(m.organicTraffic);
    expect(rankedKeywords(m.positions)).toBe(m.organicKeywords);
  });

  it("differs between domains", async () => {
    const a = await seo.getDomainMetrics({ ...q, scope: "WW" });
    const b = await seo.getDomainMetrics({ ...q, domain: "greenleafdental.com", scope: "WW" });
    expect(a.organicTraffic).not.toBe(b.organicTraffic);
  });
});

describe("cited sources and share of voice", () => {
  const brand = { name: "Acme", domain: "acme.com" };
  const comp = { name: "Rival", domain: "rival.com" };
  const base = { engine: "chatgpt" as const, prompt: "p", brandPosition: null, brandMentioned: false, brandCited: false };
  const analyses: AnswerAnalysis[] = [
    { ...base, mentioned: ["Rival"], citedHosts: ["g2.com", "rival.com", "g2.com"] },
    { ...base, mentioned: ["Acme", "Rival"], brandPosition: 1, citedHosts: ["acme.com", "g2.com"] },
  ];

  it("counts each host once per answer and labels owners", () => {
    const s = topCitedSources(analyses, brand, [comp]);
    expect(s[0]).toEqual({ host: "g2.com", answers: 2, share: 1, owner: null });
    expect(s.find((x) => x.host === "acme.com")?.owner).toBe("you");
    expect(s.find((x) => x.host === "rival.com")?.owner).toBe("Rival");
  });

  it("ranks brands by share of voice", () => {
    const lb = brandLeaderboard(analyses, brand, [comp]);
    expect(lb[0].name).toBe("Rival");
    expect(lb[0].shareOfVoice).toBeCloseTo(2 / 3);
    expect(lb.find((b) => b.isClient)?.mentionRate).toBe(0.5);
  });
});

describe("overview filters", () => {
  const project = { country: "MA" } as Project;
  it("falls back to worldwide and desktop for unknown values", () => {
    expect(parseFilters({ country: "<script>", device: "tv" }, project)).toEqual({ scope: "WW", device: "desktop", tab: "overview" });
    expect(parseFilters({ country: "gb", device: "mobile", view: "countries" }, project)).toEqual({ scope: "GB", device: "mobile", tab: "countries" });
  });
});

it("formats compact numbers", () => {
  expect(compact(1284)).toBe("1,284");
  expect(compact(12_900)).toBe("12.9K");
  expect(compact(4_200_000)).toBe("4.2M");
});
