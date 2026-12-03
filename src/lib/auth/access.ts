import type { ClientAccess, Project, WorkspaceMembership } from "@/lib/domain/types";

/**
 * Who is looking, with everything needed to decide access. Built once per request
 * from the session (see session.ts) and passed to every check below.
 *
 * Rules:
 * - Agency staff (workspace members) see and manage every project in their workspaces.
 * - A client user sees only the projects they were explicitly given, read-only.
 * - Nobody sees anything in another workspace. There is no global admin in the app.
 */
export interface Viewer {
  userId: string;
  memberships: WorkspaceMembership[];
  clientAccess: ClientAccess[];
}

export function isAgencyStaff(v: Viewer): boolean {
  return v.memberships.length > 0;
}

export function staffWorkspaceIds(v: Viewer): string[] {
  return v.memberships.map((m) => m.workspaceId);
}

export function canManageProject(v: Viewer | null, project: Pick<Project, "workspaceId">): boolean {
  return Boolean(v && v.memberships.some((m) => m.workspaceId === project.workspaceId));
}

export function canViewProject(v: Viewer | null, project: Pick<Project, "id" | "workspaceId">): boolean {
  if (!v) return false;
  return canManageProject(v, project) || v.clientAccess.some((a) => a.projectId === project.id);
}

export function canManageWorkspace(v: Viewer | null, workspaceId: string): boolean {
  return Boolean(v && v.memberships.some((m) => m.workspaceId === workspaceId));
}

export class AccessDeniedError extends Error {
  constructor() {
    super("You do not have access to this.");
  }
}
