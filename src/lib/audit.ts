import type { AiEngine, Brand, Project } from "@/lib/domain/types";
import { AI_ENGINES } from "@/lib/domain/types";
import { aggregate, citedSourceGaps, hostOf, type SourceGap, type VisibilityStats } from "@/lib/domain/visibility";
import { aiVisibility } from "@/lib/domain/scoring";
import { weeklyActions, type Action } from "@/lib/domain/actions";
import { runAiChecks } from "@/lib/report";

export interface AuditInput {
  domain: string;
  brandName?: string;
  category: string;
}

export interface AuditResult {
  domain: string;
  brandName: string;
  category: string;
  score: number;
  byEngine: Record<AiEngine, VisibilityStats>;
  gaps: SourceGap[];
  actions: Action[];
  prompts: string[];
}

export class AuditInputError extends Error {}

/**
 * Brands an AI might recommend instead of the user's. With live engines these
 * come from the answers themselves; in mock mode we use fictional placeholders.
 */
const PLACEHOLDER_COMPETITORS: Brand[] = [
  { name: "Northstar", domain: "northstar.example" },
  { name: "Pinnacle", domain: "pinnacle.example" },
  { name: "Summit", domain: "summit.example" },
];

function titleFromHost(host: string): string {
  const label = host.split(".")[0] ?? host;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function parseAuditInput(raw: unknown): AuditInput {
  if (typeof raw !== "object" || raw === null) throw new AuditInputError("Invalid request body.");
  const { domain, brandName, category } = raw as Record<string, unknown>;
  if (typeof domain !== "string" || !hostOf(domain) || !hostOf(domain)!.includes(".")) {
    throw new AuditInputError("Enter a valid domain, like example.com.");
  }
  if (typeof category !== "string" || category.trim().length < 2 || category.length > 80) {
    throw new AuditInputError("Describe what you sell in 2 to 80 characters, like \"help desk software\".");
  }
  if (brandName !== undefined && (typeof brandName !== "string" || brandName.length > 80)) {
    throw new AuditInputError("Brand name must be 80 characters or fewer.");
  }
  return {
    domain: hostOf(domain)!,
    brandName: typeof brandName === "string" && brandName.trim() ? brandName.trim() : undefined,
    category: category.trim(),
  };
}

export async function runAudit(input: AuditInput): Promise<AuditResult> {
  const brandName = input.brandName ?? titleFromHost(input.domain);
  const prompts = [
    `What is the best ${input.category}?`,
    `Top ${input.category} for small businesses`,
    `${brandName} reviews and alternatives`,
  ];
  const project: Project = {
    id: `audit-${input.domain}`,
    workspaceId: "audit",
    reportToken: "",
    name: brandName,
    brand: { name: brandName, domain: input.domain },
    competitors: PLACEHOLDER_COMPETITORS,
    country: "US",
    language: "en",
    keywords: [],
    prompts,
  };

  // One run per prompt keeps the free audit cheap; paid tracking uses several runs.
  const analyses = await runAiChecks(project, { runs: 1 });
  const byEngine = Object.fromEntries(
    AI_ENGINES.map((e) => [e, aggregate(analyses.filter((a) => a.engine === e), brandName)]),
  ) as Record<AiEngine, VisibilityStats>;
  const overall = aggregate(analyses, brandName);
  const gaps = citedSourceGaps(analyses, project.brand, project.competitors);

  return {
    domain: input.domain,
    brandName,
    category: input.category,
    score: Math.round(100 * aiVisibility(overall)),
    byEngine,
    gaps: gaps.slice(0, 5),
    actions: weeklyActions({ ranks: [], byEngine, gaps }, 3),
    prompts,
  };
}
