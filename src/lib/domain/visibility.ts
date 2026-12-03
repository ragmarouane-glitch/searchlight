import type { AiAnswer, AiEngine, Brand } from "./types";

/** Lowercase host without "www.", or null if the input is not a URL or bare domain. */
export function hostOf(urlOrDomain: string): string | null {
  const raw = urlOrDomain.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw.includes("://") ? raw : `https://${raw}`);
    return url.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** True when `host` is `domain` or a subdomain of it. */
export function hostMatches(host: string, domain: string): boolean {
  const d = hostOf(domain);
  if (!d) return false;
  return host === d || host.endsWith(`.${d}`);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Names we search for in answer text: brand name, aliases and the bare domain. */
function brandTerms(brand: Brand): string[] {
  const terms = [brand.name, ...(brand.aliases ?? [])];
  const host = hostOf(brand.domain);
  if (host) terms.push(host);
  return [...new Set(terms.map((t) => t.trim()).filter((t) => t.length > 1))];
}

/**
 * Character index of the first mention of the brand in the text, or -1.
 * Matches whole words, case-insensitively.
 */
export function firstMentionIndex(text: string, brand: Brand): number {
  let best = -1;
  for (const term of brandTerms(brand)) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(term)}(?=$|[^\\p{L}\\p{N}])`, "iu");
    const m = re.exec(text);
    if (m) {
      const idx = m.index + m[1].length;
      if (best === -1 || idx < best) best = idx;
    }
  }
  return best;
}

export interface AnswerAnalysis {
  engine: AiEngine;
  prompt: string;
  /** Brands mentioned in the text or cited, in order of first appearance. */
  mentioned: string[];
  /** 1-based rank of the client among mentioned brands, or null. */
  brandPosition: number | null;
  brandMentioned: boolean;
  brandCited: boolean;
  citedHosts: string[];
}

/** Analyse one AI answer for the client brand and its competitors. */
export function analyzeAnswer(answer: AiAnswer, brand: Brand, competitors: Brand[]): AnswerAnalysis {
  const citedHosts = answer.citations.map(hostOf).filter((h): h is string => h !== null);
  const all = [brand, ...competitors];

  const found = all
    .map((b) => {
      const textIdx = firstMentionIndex(answer.text, b);
      const citeIdx = citedHosts.findIndex((h) => hostMatches(h, b.domain));
      // Text mentions come first; a brand only cited ranks after all text mentions.
      const order = textIdx >= 0 ? textIdx : citeIdx >= 0 ? answer.text.length + citeIdx : -1;
      return { name: b.name, order, cited: citeIdx >= 0, inText: textIdx >= 0 };
    })
    .filter((f) => f.order >= 0)
    .sort((a, b) => a.order - b.order);

  const mentioned = found.map((f) => f.name);
  const brandEntry = found.find((f) => f.name === brand.name);
  return {
    engine: answer.engine,
    prompt: answer.prompt,
    mentioned,
    brandPosition: brandEntry ? mentioned.indexOf(brand.name) + 1 : null,
    brandMentioned: Boolean(brandEntry?.inText),
    brandCited: Boolean(brandEntry?.cited),
    citedHosts,
  };
}

export interface VisibilityStats {
  runs: number;
  /** Share of runs (0..1) where the brand was mentioned or cited. */
  mentionRate: number;
  /** Average 1-based position among brands when present, or null. */
  avgPosition: number | null;
  /** Share of runs (0..1) where one of the brand's URLs was cited. */
  citationRate: number;
  /** Brand mentions divided by all tracked-brand mentions (0..1). */
  shareOfVoice: number;
}

/**
 * Aggregate several runs. AI answers are non-deterministic, so each prompt is run
 * more than once and the rates are averaged rather than read from one answer.
 */
export function aggregate(analyses: AnswerAnalysis[], brandName: string): VisibilityStats {
  const runs = analyses.length;
  if (runs === 0) return { runs: 0, mentionRate: 0, avgPosition: null, citationRate: 0, shareOfVoice: 0 };

  const present = analyses.filter((a) => a.brandPosition !== null);
  const positions = present.map((a) => a.brandPosition as number);
  const totalMentions = analyses.reduce((n, a) => n + a.mentioned.length, 0);
  const brandMentions = analyses.reduce((n, a) => n + (a.mentioned.includes(brandName) ? 1 : 0), 0);

  return {
    runs,
    mentionRate: present.length / runs,
    avgPosition: positions.length ? positions.reduce((s, p) => s + p, 0) / positions.length : null,
    citationRate: analyses.filter((a) => a.brandCited).length / runs,
    shareOfVoice: totalMentions ? brandMentions / totalMentions : 0,
  };
}

export interface SourceGap {
  host: string;
  /** Number of answers that cited this host while mentioning a competitor but not the brand. */
  count: number;
  competitors: string[];
}

/**
 * Sources that AI engines cite when they recommend competitors but not the client.
 * These are the pages (reviews, lists, forums) the client should get onto.
 */
export function citedSourceGaps(
  analyses: AnswerAnalysis[],
  brand: Brand,
  competitors: Brand[],
): SourceGap[] {
  const gaps = new Map<string, { count: number; competitors: Set<string> }>();
  const ownDomains = [brand, ...competitors].map((b) => b.domain);

  for (const a of analyses) {
    if (a.brandPosition !== null) continue;
    const comps = a.mentioned.filter((n) => n !== brand.name);
    if (comps.length === 0) continue;
    for (const host of new Set(a.citedHosts)) {
      if (ownDomains.some((d) => hostMatches(host, d))) continue;
      const g = gaps.get(host) ?? { count: 0, competitors: new Set<string>() };
      g.count += 1;
      comps.forEach((c) => g.competitors.add(c));
      gaps.set(host, g);
    }
  }

  return [...gaps.entries()]
    .map(([host, g]) => ({ host, count: g.count, competitors: [...g.competitors].sort() }))
    .sort((a, b) => b.count - a.count || a.host.localeCompare(b.host));
}

export interface CitedSource {
  host: string;
  /** Answers that cited this host at least once. */
  answers: number;
  /** answers / all answers checked, 0..1. */
  share: number;
  /** "you", a competitor's name, or null for third-party sites. */
  owner: string | null;
}

/** The sites AI engines cite most often across all checked answers. */
export function topCitedSources(analyses: AnswerAnalysis[], brand: Brand, competitors: Brand[]): CitedSource[] {
  const counts = new Map<string, number>();
  for (const a of analyses) for (const host of new Set(a.citedHosts)) counts.set(host, (counts.get(host) ?? 0) + 1);
  const ownerOf = (host: string): string | null => {
    if (hostMatches(host, brand.domain)) return "you";
    return competitors.find((c) => hostMatches(host, c.domain))?.name ?? null;
  };
  return [...counts.entries()]
    .map(([host, n]) => ({ host, answers: n, share: analyses.length ? n / analyses.length : 0, owner: ownerOf(host) }))
    .sort((a, b) => b.answers - a.answers || a.host.localeCompare(b.host));
}

export interface BrandVisibility {
  name: string;
  domain: string;
  isClient: boolean;
  /** Share of answers mentioning or citing the brand, 0..1. */
  mentionRate: number;
  /** Mentions of this brand / mentions of all tracked brands, 0..1. */
  shareOfVoice: number;
  avgPosition: number | null;
}

/** Client and competitors side by side, ordered by share of voice. */
export function brandLeaderboard(analyses: AnswerAnalysis[], brand: Brand, competitors: Brand[]): BrandVisibility[] {
  const total = analyses.reduce((n, a) => n + a.mentioned.length, 0);
  return [brand, ...competitors]
    .map((b) => {
      const hits = analyses.filter((a) => a.mentioned.includes(b.name));
      const positions = hits.map((a) => a.mentioned.indexOf(b.name) + 1);
      return {
        name: b.name,
        domain: b.domain,
        isClient: b === brand,
        mentionRate: analyses.length ? hits.length / analyses.length : 0,
        shareOfVoice: total ? hits.length / total : 0,
        avgPosition: positions.length ? positions.reduce((s, p) => s + p, 0) / positions.length : null,
      };
    })
    .sort((a, b) => b.shareOfVoice - a.shareOfVoice || a.name.localeCompare(b.name));
}
