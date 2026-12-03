import { AuditInputError, parseAuditInput, runAudit } from "@/lib/audit";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const AUDITS_PER_HOUR = 5;

export async function POST(request: Request) {
  if (!rateLimit(`audit:${clientIp(request)}`, AUDITS_PER_HOUR, 3600_000)) {
    return Response.json({ error: "You have run several audits in the last hour. Please try again later." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a JSON body." }, { status: 400 });
  }
  try {
    const result = await runAudit(parseAuditInput(body));
    return Response.json(result);
  } catch (err) {
    if (err instanceof AuditInputError) return Response.json({ error: err.message }, { status: 400 });
    console.error("audit failed", err);
    return Response.json({ error: "The audit failed. Please try again." }, { status: 500 });
  }
}
