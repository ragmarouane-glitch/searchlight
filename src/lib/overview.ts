import type { CountryRow, CountryScope, DomainMetrics, ReferringDomain } from "@/lib/domain/overview";
import type { AiEngine, Device, Project } from "@/lib/domain/types";
import { AI_ENGINES } from "@/lib/domain/types";
import { aiVisibility } from "@/lib/domain/scoring";
import { getSeoMetricsProvider } from "@/lib/providers";
import { mockAiVisibility } from "@/lib/providers/mock/seo";
import type { ProjectReport } from "@/lib/report";

export interface EngineSummary {
  engine: AiEngine;
  answers: number;
  /** Answers that mention or cite the brand. */
  mentions: number;
  /** Answers that link to one of the brand's pages. */
  citedPages: number;
}

export interface DomainOverview {
  scope: CountryScope;
  device: Device;
  metrics: DomainMetrics;
  countries: CountryRow[];
  ai: {
    /** 0..100, 70% mention rate + 30% citation rate. */
    score: number;
    engines: EngineSummary[];
    mentions: number;
    citedPages: number;
  };
}

/**
 * Everything the overview page shows for one project, in one scope (worldwide or a country).
 * The AI part comes from the project's own checked prompts; the SEO part from the metrics provider.
 */
export async function buildOverview(
  project: Project,
  report: ProjectReport,
  scope: CountryScope,
  device: Device,
): Promise<DomainOverview> {
  const seo = getSeoMetricsProvider();
  const q = { domain: project.brand.domain, device, homeCountry: project.country };
  const [metrics, breakdown] = await Promise.all([seo.getDomainMetrics({ ...q, scope }), seo.getCountryBreakdown(q)]);

  const engines: EngineSummary[] = AI_ENGINES.map((engine) => {
    const s = report.byEngine[engine];
    return {
      engine,
      answers: s.runs,
      mentions: Math.round(s.mentionRate * s.runs),
      citedPages: Math.round(s.citationRate * s.runs),
    };
  });
  const mentions = engines.reduce((n, e) => n + e.mentions, 0);

  // Prompts are checked in the project's market; other markets are estimates until tracked there.
  const measuredRate = report.ai.mentionRate;
  const homeShare = breakdown.find((r) => r.country === project.country)?.trafficShare || 1;
  const countries: CountryRow[] = breakdown.map((row) => {
    if (row.country === project.country) {
      return { ...row, aiVisibility: measuredRate, aiMentions: mentions, measured: true };
    }
    const answers = report.ai.runs * Math.min(1, row.trafficShare / homeShare);
    const est = mockAiVisibility(project.brand.domain, row.country, measuredRate, answers);
    return { ...row, aiVisibility: est.visibility, aiMentions: est.mentions, measured: false };
  });

  return {
    scope,
    device,
    metrics,
    countries,
    ai: {
      score: Math.round(aiVisibility(report.ai) * 100),
      engines,
      mentions,
      citedPages: engines.reduce((n, e) => n + e.citedPages, 0),
    },
  };
}

export async function referringDomains(project: Project, limit = 12): Promise<ReferringDomain[]> {
  return getSeoMetricsProvider().getReferringDomains(project.brand.domain, limit);
}
