import { repo } from "@/lib/data";
import { buildRanks } from "@/lib/report";
import { DEMO_WORKSPACE_ID } from "@/lib/data";

/**
 * Daily job: check rankings for every project and save a snapshot, so the next
 * day's report can show changes. Call it from Vercel Cron (or any scheduler)
 * with `Authorization: Bearer $CRON_SECRET`.
 * TODO: iterate all workspaces once accounts exist, and queue work instead of one request.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const projects = await repo().listProjects(DEMO_WORKSPACE_ID);
  let saved = 0;
  for (const project of projects) {
    const ranks = await buildRanks(project);
    await repo().saveRankSnapshot({ projectId: project.id, ranks, takenAt: new Date().toISOString() });
    saved++;
  }
  return Response.json({ projects: saved });
}
