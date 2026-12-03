import { describe, expect, it } from "vitest";
import { canManageProject, canManageWorkspace, canViewProject, isAgencyStaff, type Viewer } from "./access";
import { decodeSession, encodeSession } from "./session";
import { MemoryRepository } from "@/lib/data/memory";

const brightdesk = { id: "brightdesk", workspaceId: "demo-agency" };
const greenleaf = { id: "greenleaf-dental", workspaceId: "demo-agency" };
const otherAgencyProject = { id: "x", workspaceId: "other-agency" };

const agencyOwner: Viewer = { userId: "a", memberships: [{ userId: "a", workspaceId: "demo-agency", role: "owner" }], clientAccess: [] };
const brightdeskClient: Viewer = { userId: "c", memberships: [], clientAccess: [{ userId: "c", projectId: "brightdesk" }] };
const otherAgencyOwner: Viewer = { userId: "o", memberships: [{ userId: "o", workspaceId: "other-agency", role: "owner" }], clientAccess: [] };

describe("access rules", () => {
  it("lets agency staff see and manage only their own workspace", () => {
    expect(isAgencyStaff(agencyOwner)).toBe(true);
    expect(canManageProject(agencyOwner, brightdesk)).toBe(true);
    expect(canViewProject(agencyOwner, greenleaf)).toBe(true);
    expect(canViewProject(agencyOwner, otherAgencyProject)).toBe(false);
    expect(canManageWorkspace(agencyOwner, "other-agency")).toBe(false);
    expect(canViewProject(otherAgencyOwner, brightdesk)).toBe(false);
  });

  it("lets a client see only their own site, read-only", () => {
    expect(isAgencyStaff(brightdeskClient)).toBe(false);
    expect(canViewProject(brightdeskClient, brightdesk)).toBe(true);
    expect(canManageProject(brightdeskClient, brightdesk)).toBe(false);
    expect(canViewProject(brightdeskClient, greenleaf)).toBe(false);
    expect(canViewProject(brightdeskClient, otherAgencyProject)).toBe(false);
  });

  it("denies anonymous visitors", () => {
    expect(canViewProject(null, brightdesk)).toBe(false);
    expect(canManageProject(null, brightdesk)).toBe(false);
  });
});

describe("session cookie", () => {
  it("round-trips and rejects tampering", () => {
    const raw = encodeSession("u-brightdesk");
    expect(decodeSession(raw)).toBe("u-brightdesk");
    const [, sig] = raw.split(".");
    expect(decodeSession(`u-greenleaf.${sig}`)).toBeNull();
    expect(decodeSession("u-greenleaf")).toBeNull();
    expect(decodeSession(undefined)).toBeNull();
  });
});

describe("demo data isolation", () => {
  it("seeds each client with access to exactly one site", async () => {
    const repo = new MemoryRepository();
    expect(await repo.listClientAccessForUser("u-brightdesk")).toEqual([{ userId: "u-brightdesk", projectId: "brightdesk" }]);
    expect(await repo.listClientAccessForUser("u-greenleaf")).toEqual([{ userId: "u-greenleaf", projectId: "greenleaf-dental" }]);
    expect(await repo.listMemberships("u-brightdesk")).toEqual([]);
    expect(await repo.listProjects("other-agency")).toEqual([]);
  });

  it("removes client access when a project is deleted or access is revoked", async () => {
    const repo = new MemoryRepository();
    await repo.revokeClientAccess("brightdesk", "u-brightdesk");
    expect(await repo.listClientUsers("brightdesk")).toEqual([]);
    await repo.grantClientAccess("greenleaf-dental", "u-brightdesk");
    await repo.deleteProject("greenleaf-dental");
    expect(await repo.listClientAccessForUser("u-brightdesk")).toEqual([]);
  });
});
