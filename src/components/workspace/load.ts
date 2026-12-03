import type { CountryScope } from "@/lib/domain/overview";
import type { Device, Project } from "@/lib/domain/types";
import { buildOverview } from "@/lib/overview";
import { buildReport } from "@/lib/report";
import { MARKETS } from "@/lib/providers/mock/seo";
import type { OverviewTab } from "./OverviewView";

type SP = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Reads the overview filters from the URL, ignoring anything unexpected. */
export function parseFilters(sp: SP, project: Project): { scope: CountryScope; device: Device; tab: OverviewTab } {
  const c = one(sp.country)?.toUpperCase();
  const known = c && (MARKETS.some((m) => m.code === c) || c === project.country);
  return {
    scope: known ? c : "WW",
    device: one(sp.device) === "mobile" ? "mobile" : "desktop",
    tab: one(sp.view) === "countries" ? "countries" : "overview",
  };
}

/** Loads a project's report and overview. Call only after the access check has passed. */
export async function loadWorkspace(project: Project, sp: SP) {
  const filters = parseFilters(sp, project);
  const report = await buildReport(project);
  const overview = await buildOverview(project, report, filters.scope, filters.device);
  return { report, overview, ...filters };
}
