import { AuditInputError, parseAuditInput, runAudit } from "@/lib/audit";

export async function POST(request: Request) {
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
