import type { AiAnswer, BotHit, ClientAccess, Project, RankResult, User, Workspace, WorkspaceMembership } from "@/lib/domain/types";

export type ProjectInput = Omit<Project, "id" | "workspaceId" | "reportToken">;

export interface StoredRankSnapshot {
  projectId: string;
  ranks: RankResult[];
  takenAt: string;
}

/**
 * Everything the app reads or writes goes through this interface.
 * `memory.ts` implements it today; a Supabase implementation replaces it later
 * (see supabase/migrations for the matching schema).
 */
export interface Repository {
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(input: Omit<User, "id">): Promise<User>;
  /** Demo sign-in only: every user, to pick one from a list. */
  listUsers(): Promise<User[]>;

  listMemberships(userId: string): Promise<WorkspaceMembership[]>;
  addMembership(m: WorkspaceMembership): Promise<void>;

  listClientAccessForUser(userId: string): Promise<ClientAccess[]>;
  listClientUsers(projectId: string): Promise<User[]>;
  grantClientAccess(projectId: string, userId: string): Promise<void>;
  revokeClientAccess(projectId: string, userId: string): Promise<void>;

  getWorkspace(id: string): Promise<Workspace | undefined>;
  updateWorkspace(id: string, patch: Partial<Omit<Workspace, "id">>): Promise<Workspace>;

  listProjects(workspaceId: string): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  getProjectByReportToken(token: string): Promise<Project | undefined>;
  createProject(workspaceId: string, input: ProjectInput): Promise<Project>;
  updateProject(id: string, input: ProjectInput): Promise<Project>;
  deleteProject(id: string): Promise<void>;

  saveRankSnapshot(snapshot: StoredRankSnapshot): Promise<void>;
  /** Most recent snapshot taken strictly before `before`, if any. */
  previousRankSnapshot(projectId: string, before: string): Promise<StoredRankSnapshot | undefined>;

  /** Shared answer cache: one paid AI call serves every customer tracking the same prompt. */
  getCachedAnswer(key: string): Promise<AiAnswer | undefined>;
  putCachedAnswer(key: string, answer: AiAnswer): Promise<void>;

  addBotHit(projectId: string, hit: BotHit): Promise<boolean>;
  /** Hits since the given ISO time. */
  getBotHits(projectId: string, since: string): Promise<BotHit[]>;
}
