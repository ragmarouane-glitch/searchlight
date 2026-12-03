import { repo } from "@/lib/data";
import { classifyReferrer, classifyUserAgent } from "@/lib/domain/bots";

/**
 * Receives hits from the site snippet (see workers/ai-bot-logger.js).
 * Only AI crawler visits and AI-referred visits are stored; other traffic is dropped.
 * If COLLECT_TOKEN is set, requests must send it in the x-searchlight-key header.
 * TODO before production: per-project keys stored in the database, and rate limiting.
 */
export async function POST(request: Request) {
  const token = process.env.COLLECT_TOKEN;
  if (token && request.headers.get("x-searchlight-key") !== token) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Send a JSON body." }, { status: 400 });
  }

  const { projectId, userAgent, path, referrer } = body;
  if (typeof projectId !== "string" || typeof userAgent !== "string" || typeof path !== "string") {
    return Response.json({ error: "projectId, userAgent and path are required." }, { status: 400 });
  }
  const ref = typeof referrer === "string" ? referrer : null;
  if (!classifyUserAgent(userAgent) && !classifyReferrer(ref)) {
    return Response.json({ stored: false, reason: "not AI traffic" });
  }

  const ok = await repo().addBotHit(projectId, {
    userAgent: userAgent.slice(0, 512),
    path: path.slice(0, 512),
    referrer: ref?.slice(0, 512) ?? null,
    at: new Date().toISOString(),
  });
  if (!ok) return Response.json({ error: "Unknown project." }, { status: 404 });
  return Response.json({ stored: true });
}
