import { describe, expect, it } from "vitest";
import { MemoryRepository } from "./memory";
import { parseProjectForm, projectToFormValues, type ProjectFormValues } from "./validation";
import { getPlan } from "@/lib/plans";

const valid: ProjectFormValues = {
  name: "Acme client",
  brandName: "Acme",
  domain: "https://www.acme.com/",
  aliases: "Acme Inc, ACME",
  competitors: "Globex, globex.com\nInitech, https://initech.io",
  country: "US",
  language: "en",
  keywords: "crm software\ncrm software\nbest crm",
  prompts: "What is the best CRM?",
};

describe("parseProjectForm", () => {
  const plan = getPlan("freelancer");

  it("normalises domains, dedupes lines and parses competitors", () => {
    const r = parseProjectForm(valid, plan, { keywords: 0, prompts: 0 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.input.brand).toEqual({ name: "Acme", domain: "acme.com", aliases: ["Acme Inc", "ACME"] });
    expect(r.input.competitors).toEqual([
      { name: "Globex", domain: "globex.com" },
      { name: "Initech", domain: "initech.io" },
    ]);
    expect(r.input.keywords).toEqual(["crm software", "best crm"]);
  });

  it("reports field errors", () => {
    const r = parseProjectForm({ ...valid, domain: "nope", competitors: "Globex" }, plan, { keywords: 0, prompts: 0 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.domain).toMatch(/domain/);
  });

  it("flags a bad competitor line", () => {
    const r = parseProjectForm({ ...valid, competitors: "Globex" }, plan, { keywords: 0, prompts: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.competitors).toMatch(/Line 1/);
  });

  it("enforces plan limits across the workspace", () => {
    const r = parseProjectForm(valid, plan, { keywords: plan.trackedKeywords - 1, prompts: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.keywords).toMatch(/300 keywords/);
  });

  it("round-trips through form values", () => {
    const r = parseProjectForm(valid, plan, { keywords: 0, prompts: 0 });
    if (!r.ok) throw new Error("expected valid");
    const again = parseProjectForm(projectToFormValues(r.input), plan, { keywords: 0, prompts: 0 });
    expect(again).toEqual(r);
  });
});

describe("MemoryRepository", () => {
  it("creates, updates, finds by report token and deletes projects", async () => {
    const repo = new MemoryRepository({ seed: false });
    const parsed = parseProjectForm(valid, getPlan("agency"), { keywords: 0, prompts: 0 });
    if (!parsed.ok) throw new Error("expected valid");

    const p = await repo.createProject("ws1", parsed.input);
    expect(p.reportToken.length).toBeGreaterThan(16);
    expect(await repo.listProjects("ws1")).toHaveLength(1);
    expect(await repo.listProjects("ws2")).toHaveLength(0);
    expect((await repo.getProjectByReportToken(p.reportToken))?.id).toBe(p.id);

    const updated = await repo.updateProject(p.id, { ...parsed.input, name: "Renamed" });
    expect(updated.reportToken).toBe(p.reportToken);
    expect(updated.name).toBe("Renamed");

    await repo.deleteProject(p.id);
    expect(await repo.getProject(p.id)).toBeUndefined();
  });

  it("returns the latest snapshot before a date and filters bot hits by time", async () => {
    const repo = new MemoryRepository({ seed: false });
    const parsed = parseProjectForm(valid, getPlan("agency"), { keywords: 0, prompts: 0 });
    if (!parsed.ok) throw new Error("expected valid");
    const p = await repo.createProject("ws1", parsed.input);

    await repo.saveRankSnapshot({ projectId: p.id, ranks: [], takenAt: "2026-12-01T06:00:00Z" });
    await repo.saveRankSnapshot({ projectId: p.id, ranks: [], takenAt: "2026-12-02T06:00:00Z" });
    await repo.saveRankSnapshot({ projectId: p.id, ranks: [], takenAt: "2026-12-03T06:00:00Z" });
    expect((await repo.previousRankSnapshot(p.id, "2026-12-03"))?.takenAt).toBe("2026-12-02T06:00:00Z");

    await repo.addBotHit(p.id, { userAgent: "GPTBot", path: "/", at: "2026-11-01T00:00:00Z" });
    await repo.addBotHit(p.id, { userAgent: "GPTBot", path: "/", at: "2026-12-02T00:00:00Z" });
    expect(await repo.getBotHits(p.id, "2026-11-26T00:00:00Z")).toHaveLength(1);
    expect(await repo.addBotHit("missing", { userAgent: "GPTBot", path: "/", at: "" })).toBe(false);
  });
});
