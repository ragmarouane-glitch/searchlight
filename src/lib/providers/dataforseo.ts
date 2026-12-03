import type { RankLookup, RankQuery, SerpProvider } from "./types";
import { hostMatches } from "@/lib/domain/visibility";

/** DataForSEO location names for the countries we support first. Extend as we expand. */
export const LOCATION_NAMES: Record<string, string> = {
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  FR: "France",
  DE: "Germany",
  ES: "Spain",
  MA: "Morocco",
  AE: "United Arab Emirates",
};

interface DfsItem {
  type: string;
  rank_group?: number;
  domain?: string;
  url?: string;
}

interface DfsResponse {
  status_code: number;
  status_message: string;
  tasks?: { status_code: number; status_message: string; result?: { items?: DfsItem[] }[] | null }[];
}

/**
 * Google organic rank lookups through the DataForSEO SERP API (live mode).
 * Docs: https://docs.dataforseo.com/v3/serp/google/organic/live/advanced/
 */
export class DataForSeoSerpProvider implements SerpProvider {
  readonly name = "dataforseo";

  constructor(
    private readonly login: string,
    private readonly password: string,
    private readonly baseUrl = "https://api.dataforseo.com",
  ) {}

  async checkRank(q: RankQuery): Promise<RankLookup> {
    const body = [
      {
        keyword: q.keyword,
        location_name: LOCATION_NAMES[q.country.toUpperCase()] ?? LOCATION_NAMES.US,
        language_code: q.language,
        device: q.device,
        depth: 100,
      },
    ];
    const res = await fetch(`${this.baseUrl}/v3/serp/google/organic/live/advanced`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.login}:${this.password}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`DataForSEO HTTP ${res.status}`);
    const json = (await res.json()) as DfsResponse;
    const task = json.tasks?.[0];
    if (!task || task.status_code !== 20000) {
      throw new Error(`DataForSEO task failed: ${task?.status_message ?? json.status_message}`);
    }
    return parseSerpItems(task.result?.[0]?.items ?? [], q.domain);
  }
}

/** Exported for tests: find the domain's best organic position and whether an AI Overview showed. */
export function parseSerpItems(items: DfsItem[], domain: string): RankLookup {
  const hasAiOverview = items.some((i) => i.type === "ai_overview");
  const hit = items.find((i) => i.type === "organic" && i.domain && hostMatches(i.domain.replace(/^www\./, ""), domain));
  return {
    position: hit?.rank_group ?? null,
    url: hit?.url ?? null,
    hasAiOverview,
  };
}
