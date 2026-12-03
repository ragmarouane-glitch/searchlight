import type { AiEngine, Device, Project, RankResult } from "@/lib/domain/types";
import { AI_ENGINES } from "@/lib/domain/types";
import {
  aggregate,
  analyzeAnswer,
  citedSourceGaps,
  type AnswerAnalysis,
  type SourceGap,
  type VisibilityStats,
} from "@/lib/domain/visibility";
import { summarizeHits, type BotSummary } from "@/lib/domain/bots";
import { combinedScore, searchVisibility } from "@/lib/domain/scoring";
import { weeklyActions, type Action } from "@/lib/domain/actions";
import { getAiEngineProvider, getSerpProvider } from "@/lib/providers";
import { getBotHits, keywordVolume } from "@/lib/data/store";
import { seededRandom } from "@/lib/providers/mock/rng";

/** Each prompt is asked this many times per engine; rates are averaged across runs. */
export const RUNS_PER_PROMPT = 3;

export interface PromptRow {
  prompt: string;
  byEngine: Partial<Record<AiEngine, VisibilityStats>>;
}

export interface ProjectReport {
  project: Project;
  score: number;
  searchVisibility: number;
  ai: VisibilityStats;
  byEngine: Record<AiEngine, VisibilityStats>;
  prompts: PromptRow[];
  ranks: RankResult[];
  gaps: SourceGap[];
  bots: BotSummary;
  actions: Action[];
  generatedAt: string;
}

/** Mock previous position for week-over-week change until history lives in the database. */
function mockPrevious(position: number | null, key: string): number | null {
  if (position === null) return null;
  const rand = seededRandom(`prev|${key}`);
  return Math.max(1, position + Math.round((rand() - 0.5) * 8));
}

export async function buildRanks(project: Project, device: Device = "desktop"): Promise<RankResult[]> {
  const serp = getSerpProvider();
  const checkedAt = new Date().toISOString();
  return Promise.all(
    project.keywords.map(async (keyword) => {
      const r = await serp.checkRank({
        keyword,
        domain: project.brand.domain,
        country: project.country,
        language: project.language,
        device,
      });
      return {
        keyword,
        device,
        position: r.position,
        previousPosition: serp.name === "mock" ? mockPrevious(r.position, `${project.id}|${keyword}`) : null,
        url: r.url,
        volume: keywordVolume(keyword),
        hasAiOverview: r.hasAiOverview,
        checkedAt,
      };
    }),
  );
}

export async function runAiChecks(project: Project, engines: AiEngine[] = AI_ENGINES): Promise<AnswerAnalysis[]> {
  const ai = getAiEngineProvider([project.brand, ...project.competitors]);
  const jobs: Promise<AnswerAnalysis>[] = [];
  for (const prompt of project.prompts) {
    for (const engine of engines) {
      for (let run = 0; run < RUNS_PER_PROMPT; run++) {
        jobs.push(
          ai
            .ask({ engine, prompt, country: project.country, run })
            .then((answer) => analyzeAnswer(answer, project.brand, project.competitors)),
        );
      }
    }
  }
  return Promise.all(jobs);
}

export async function buildReport(project: Project): Promise<ProjectReport> {
  const [ranks, analyses] = await Promise.all([buildRanks(project), runAiChecks(project)]);
  const brandName = project.brand.name;

  const byEngine = Object.fromEntries(
    AI_ENGINES.map((e) => [e, aggregate(analyses.filter((a) => a.engine === e), brandName)]),
  ) as Record<AiEngine, VisibilityStats>;

  const prompts: PromptRow[] = project.prompts.map((prompt) => ({
    prompt,
    byEngine: Object.fromEntries(
      AI_ENGINES.map((e) => [
        e,
        aggregate(analyses.filter((a) => a.prompt === prompt && a.engine === e), brandName),
      ]),
    ),
  }));

  const ai = aggregate(analyses, brandName);
  const gaps = citedSourceGaps(analyses, project.brand, project.competitors);
  const bots = summarizeHits(getBotHits(project.id));

  return {
    project,
    score: combinedScore(ranks, ai),
    searchVisibility: searchVisibility(ranks),
    ai,
    byEngine,
    prompts,
    ranks,
    gaps,
    bots,
    actions: weeklyActions({ ranks, byEngine, gaps, bots }),
    generatedAt: new Date().toISOString(),
  };
}
