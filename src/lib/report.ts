import type { AiEngine, Device, Project, RankResult } from "@/lib/domain/types";
import { AI_ENGINES } from "@/lib/domain/types";
import {
  aggregate,
  analyzeAnswer,
  brandLeaderboard,
  citedSourceGaps,
  topCitedSources,
  type AnswerAnalysis,
  type BrandVisibility,
  type CitedSource,
  type SourceGap,
  type VisibilityStats,
} from "@/lib/domain/visibility";
import { summarizeHits, type BotSummary } from "@/lib/domain/bots";
import { combinedScore, searchVisibility } from "@/lib/domain/scoring";
import { weeklyActions, type Action } from "@/lib/domain/actions";
import { getAiEngineProvider, getSerpProvider } from "@/lib/providers";
import { liveEngines } from "@/lib/providers/ai-live";
import { keywordVolume, repo } from "@/lib/data";
import { seededRandom } from "@/lib/providers/mock/rng";

/** Each prompt is asked this many times per engine; rates are averaged across runs. */
export const RUNS_PER_PROMPT = 3;

/** AI answers are reused for this many days (weekly checks keep API costs low). */
const AI_CACHE_DAYS = Number(process.env.AI_CACHE_DAYS || 7);

function answerCacheKey(engine: AiEngine, country: string, prompt: string, run: number): string {
  const period = Math.floor(Date.now() / 864e5 / AI_CACHE_DAYS);
  return [engine, country.toUpperCase(), period, run, prompt.trim().toLowerCase()].join("|");
}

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
  sources: CitedSource[];
  leaderboard: BrandVisibility[];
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

/**
 * Live rank checks cost money per keyword, so results are reused for the rest of the UTC day.
 * Keyed by everything that changes the answer; concurrent page loads share one in-flight check.
 */
const rankCache: Map<string, Promise<RankResult[]>> =
  ((globalThis as { __slRankCache?: Map<string, Promise<RankResult[]>> }).__slRankCache ??= new Map());

export async function buildRanks(project: Project, device: Device = "desktop"): Promise<RankResult[]> {
  const serp = getSerpProvider();
  if (serp.name === "mock") return checkRanks(project, device);
  const day = new Date().toISOString().slice(0, 10);
  const key = [project.id, project.brand.domain, project.country, project.language, device, day, ...project.keywords].join("|");
  let hit = rankCache.get(key);
  if (!hit) {
    hit = checkRanks(project, device);
    rankCache.set(key, hit);
    hit.catch(() => rankCache.delete(key)); // a failed check is retried next time
    for (const k of rankCache.keys()) if (!k.includes(`|${day}|`)) rankCache.delete(k);
  }
  return hit;
}

async function checkRanks(project: Project, device: Device): Promise<RankResult[]> {
  const serp = getSerpProvider();
  const checkedAt = new Date().toISOString();
  const previous = await repo().previousRankSnapshot(project.id, checkedAt.slice(0, 10));
  const previousPosition = (keyword: string, position: number | null): number | null => {
    const prev = previous?.ranks.find((r) => r.keyword === keyword && r.device === device);
    if (prev) return prev.position;
    return serp.name === "mock" ? mockPrevious(position, `${project.id}|${keyword}`) : null;
  };
  return Promise.all(
    project.keywords.map(async (keyword) => {
      // One failed lookup shouldn't take the whole page down: show it as not ranking.
      const r = await serp
        .checkRank({ keyword, domain: project.brand.domain, country: project.country, language: project.language, device })
        .catch((err: unknown) => {
          console.error(`Rank check failed for "${keyword}":`, err instanceof Error ? err.message : err);
          return { position: null, url: null, hasAiOverview: false };
        });
      return {
        keyword,
        device,
        position: r.position,
        previousPosition: previousPosition(keyword, r.position),
        url: r.url,
        volume: keywordVolume(keyword),
        hasAiOverview: r.hasAiOverview,
        checkedAt,
      };
    }),
  );
}

export async function runAiChecks(
  project: Project,
  options: { engines?: AiEngine[]; runs?: number } = {},
): Promise<AnswerAnalysis[]> {
  const engines = options.engines ?? AI_ENGINES;
  const runs = options.runs ?? RUNS_PER_PROMPT;
  const ai = getAiEngineProvider([project.brand, ...project.competitors]);
  const store = repo();
  // Only live answers are shared: they do not depend on who asks. Mock answers are built
  // from the project's own brands, so they must never be reused for another project.
  const live = new Set(liveEngines());

  const ask = async (engine: AiEngine, prompt: string, run: number) => {
    const key = answerCacheKey(engine, project.country, prompt, run);
    let answer = live.has(engine) ? await store.getCachedAnswer(key) : undefined;
    if (!answer) {
      answer = await ai.ask({ engine, prompt, country: project.country, run });
      if (live.has(engine)) await store.putCachedAnswer(key, answer);
    }
    return analyzeAnswer(answer, project.brand, project.competitors);
  };

  const jobs: Promise<AnswerAnalysis | null>[] = [];
  for (const prompt of project.prompts) {
    for (const engine of engines) {
      for (let run = 0; run < runs; run++) {
        // One failing engine call should not break the whole report.
        jobs.push(ask(engine, prompt, run).catch((err) => {
          console.error(`AI check failed (${engine})`, err);
          return null;
        }));
      }
    }
  }
  return (await Promise.all(jobs)).filter((a): a is AnswerAnalysis => a !== null);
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
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const bots = summarizeHits(await repo().getBotHits(project.id, weekAgo));

  return {
    project,
    score: combinedScore(ranks, ai),
    searchVisibility: searchVisibility(ranks),
    ai,
    byEngine,
    prompts,
    ranks,
    gaps,
    sources: topCitedSources(analyses, project.brand, project.competitors),
    leaderboard: brandLeaderboard(analyses, project.brand, project.competitors),
    bots,
    actions: weeklyActions({ ranks, byEngine, gaps, bots }),
    generatedAt: new Date().toISOString(),
  };
}
