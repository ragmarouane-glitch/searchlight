import type { AiEngine, RankResult } from "./types";
import { ENGINE_LABELS } from "./types";
import type { SourceGap, VisibilityStats } from "./visibility";
import type { BotSummary } from "./bots";

export type ActionKind = "source_gap" | "engine_gap" | "striking_distance" | "rank_drop" | "bot_access";

export interface Action {
  kind: ActionKind;
  title: string;
  detail: string;
  /** Higher runs first. */
  priority: number;
}

export interface ActionInput {
  ranks: RankResult[];
  byEngine: Partial<Record<AiEngine, VisibilityStats>>;
  gaps: SourceGap[];
  bots?: BotSummary;
}

/** Build the weekly list of plain-English tasks, highest impact first. */
export function weeklyActions(input: ActionInput, limit = 5): Action[] {
  const out: Action[] = [];

  for (const g of input.gaps.slice(0, 3)) {
    out.push({
      kind: "source_gap",
      title: `Get mentioned on ${g.host}`,
      detail: `AI answers cited ${g.host} ${g.count} time${g.count === 1 ? "" : "s"} while recommending ${g.competitors.join(", ")} and not you. Get listed, reviewed or quoted there.`,
      priority: 80 + Math.min(g.count, 10),
    });
  }

  for (const [engine, stats] of Object.entries(input.byEngine) as [AiEngine, VisibilityStats][]) {
    if (stats.runs > 0 && stats.mentionRate < 0.3) {
      out.push({
        kind: "engine_gap",
        title: `Improve your presence in ${ENGINE_LABELS[engine]}`,
        detail: `You appear in ${Math.round(stats.mentionRate * 100)}% of ${ENGINE_LABELS[engine]} answers to your tracked prompts. Publish a clear comparison or FAQ page that answers those prompts directly, with facts and figures.`,
        priority: 60 + Math.round((0.3 - stats.mentionRate) * 50),
      });
    }
  }

  for (const r of input.ranks) {
    if (r.position !== null && r.previousPosition !== null && r.position - r.previousPosition >= 3) {
      out.push({
        kind: "rank_drop",
        title: `"${r.keyword}" dropped from #${r.previousPosition} to #${r.position}`,
        detail: `Check ${r.url ?? "the ranking page"} for recent changes, and compare it with the pages that moved above it.`,
        priority: 70 + Math.min(r.position - r.previousPosition, 20),
      });
    }
  }

  const striking = input.ranks
    .filter((r) => r.position !== null && r.position >= 4 && r.position <= 15)
    .sort((a, b) => (b.volume ?? 0) - (a.volume ?? 0))
    .slice(0, 2);
  for (const r of striking) {
    out.push({
      kind: "striking_distance",
      title: `Push "${r.keyword}" from #${r.position} into the top 3`,
      detail: `${r.volume ? `${r.volume.toLocaleString("en-US")} searches a month. ` : ""}Refresh ${r.url ?? "the page"}: answer the question in the first paragraph, add missing subtopics and link to it from related pages.`,
      priority: 50 + Math.min(Math.round((r.volume ?? 0) / 1000), 20),
    });
  }

  if (input.bots && input.bots.totalCrawls === 0) {
    out.push({
      kind: "bot_access",
      title: "No AI crawler visits recorded",
      detail: "Install the AI bot logger if it isn't set up yet. If it is, check that robots.txt and your firewall allow OAI-SearchBot, Claude-SearchBot and PerplexityBot, so AI search engines can read your pages.",
      priority: 75,
    });
  }

  return out.sort((a, b) => b.priority - a.priority).slice(0, limit);
}
