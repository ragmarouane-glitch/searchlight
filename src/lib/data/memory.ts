import { randomBytes, randomUUID } from "node:crypto";
import type { AiAnswer, BotHit, ClientAccess, Project, User, Workspace, WorkspaceMembership } from "@/lib/domain/types";
import { AI_BOTS, AI_REFERRERS } from "@/lib/domain/bots";
import { pick, seededRandom } from "@/lib/providers/mock/rng";
import type { ProjectInput, Repository, StoredRankSnapshot } from "./repository";

/** The demo agency workspace used until real sign-up exists. */
export const DEMO_WORKSPACE_ID = "demo-agency";

/** Fictional demo users for the demo sign-in screen. */
export const DEMO_USERS: User[] = [
  { id: "u-agency-owner", email: "owner@demo-agency.example", name: "Sara (Demo Agency owner)" },
  { id: "u-brightdesk", email: "client@brightdesk.example", name: "Brightdesk (client)" },
  { id: "u-greenleaf", email: "client@greenleafdental.example", name: "Greenleaf Dental (client)" },
  { id: "u-other-agency", email: "owner@other-agency.example", name: "Omar (Other Agency owner)" },
];

function newToken(): string {
  return randomBytes(18).toString("base64url");
}

function demoProjects(): Project[] {
  return [
    {
      id: "brightdesk",
      workspaceId: DEMO_WORKSPACE_ID,
      reportToken: "demo-brightdesk",
      name: "Brightdesk (demo client)",
      brand: { name: "Brightdesk", domain: "brightdesk.example", aliases: ["Bright Desk"] },
      competitors: [
        { name: "Helpwave", domain: "helpwave.example" },
        { name: "TicketNest", domain: "ticketnest.example" },
        { name: "SupportHub", domain: "supporthub.example" },
      ],
      country: "US",
      language: "en",
      keywords: [
        "help desk software",
        "customer support ticketing system",
        "best help desk for small business",
        "shared inbox for support teams",
        "zendesk alternatives",
        "live chat and ticketing tool",
      ],
      prompts: [
        "What is the best help desk software for a small business?",
        "Which ticketing tools do support teams recommend?",
        "Affordable alternatives to enterprise help desk tools",
      ],
    },
    {
      id: "greenleaf-dental",
      workspaceId: DEMO_WORKSPACE_ID,
      reportToken: "demo-greenleaf",
      name: "Greenleaf Dental (demo client)",
      brand: { name: "Greenleaf Dental", domain: "greenleafdental.example" },
      competitors: [
        { name: "Riverside Smiles", domain: "riversidesmiles.example" },
        { name: "Oakwood Family Dentistry", domain: "oakwooddentistry.example" },
      ],
      country: "US",
      language: "en",
      keywords: ["dentist near me", "emergency dentist austin", "teeth whitening austin", "invisalign austin", "family dentist austin tx"],
      prompts: ["Who is the best family dentist in Austin, TX?", "Where can I get emergency dental care in Austin?"],
    },
  ];
}

function seedBotHits(projectId: string): BotHit[] {
  const rand = seededRandom(`bots|${projectId}`);
  const paths = ["/", "/pricing", "/blog", "/features", "/about", "/compare"];
  const hits: BotHit[] = [];
  const now = Date.now();
  const count = 60 + Math.floor(rand() * 120);
  for (let i = 0; i < count; i++) {
    const at = new Date(now - Math.floor(rand() * 7 * 864e5)).toISOString();
    if (rand() < 0.75) {
      const bot = pick(rand, AI_BOTS);
      hits.push({ userAgent: `Mozilla/5.0 (compatible; ${bot.token}/1.0)`, path: pick(rand, paths), at });
    } else {
      const ref = pick(rand, AI_REFERRERS);
      hits.push({ userAgent: "Mozilla/5.0", path: pick(rand, paths), referrer: `https://${ref.domain}/`, at });
    }
  }
  return hits;
}

interface MemoryState {
  users: Map<string, User>;
  memberships: WorkspaceMembership[];
  clientAccess: ClientAccess[];
  workspaces: Map<string, Workspace>;
  projects: Map<string, Project>;
  snapshots: StoredRankSnapshot[];
  botHits: Map<string, BotHit[]>;
  answers: Map<string, AiAnswer>;
}

function freshState(seed: boolean): MemoryState {
  const state: MemoryState = { users: new Map(), memberships: [], clientAccess: [], workspaces: new Map(), projects: new Map(), snapshots: [], botHits: new Map(), answers: new Map() };
  if (seed) {
    state.workspaces.set(DEMO_WORKSPACE_ID, {
      id: DEMO_WORKSPACE_ID,
      name: "Demo Agency",
      reportBrandName: "Demo Agency",
      reportColor: "#4f46e5",
      plan: "agency",
    });
    for (const p of demoProjects()) {
      state.projects.set(p.id, p);
      state.botHits.set(p.id, seedBotHits(p.id));
    }
    for (const u of DEMO_USERS) state.users.set(u.id, u);
    state.memberships.push({ userId: "u-agency-owner", workspaceId: DEMO_WORKSPACE_ID, role: "owner" });
    state.clientAccess.push({ userId: "u-brightdesk", projectId: "brightdesk" });
    state.clientAccess.push({ userId: "u-greenleaf", projectId: "greenleaf-dental" });
    // A second agency, to show that agencies cannot see each other's clients.
    state.workspaces.set("other-agency", { id: "other-agency", name: "Other Agency", reportBrandName: "Other Agency", reportColor: "#0f766e", plan: "freelancer" });
    state.memberships.push({ userId: "u-other-agency", workspaceId: "other-agency", role: "owner" });
  }
  return state;
}

/**
 * In-memory repository. Data resets when the server restarts, which is fine for
 * the demo and for tests; production uses the Supabase repository instead.
 */
export class MemoryRepository implements Repository {
  private state: MemoryState;

  constructor(options: { seed?: boolean } = {}) {
    this.state = freshState(options.seed ?? true);
  }

  async getUser(id: string) {
    return this.state.users.get(id);
  }

  async getUserByEmail(email: string) {
    const e = email.trim().toLowerCase();
    return [...this.state.users.values()].find((u) => u.email.toLowerCase() === e);
  }

  async createUser(input: Omit<User, "id">) {
    const user: User = { ...input, email: input.email.trim().toLowerCase(), id: randomUUID() };
    this.state.users.set(user.id, user);
    return user;
  }

  async listUsers() {
    return [...this.state.users.values()];
  }

  async listMemberships(userId: string) {
    return this.state.memberships.filter((m) => m.userId === userId);
  }

  async addMembership(m: WorkspaceMembership) {
    if (!this.state.memberships.some((x) => x.userId === m.userId && x.workspaceId === m.workspaceId)) {
      this.state.memberships.push(m);
    }
  }

  async listClientAccessForUser(userId: string) {
    return this.state.clientAccess.filter((a) => a.userId === userId);
  }

  async listClientUsers(projectId: string) {
    return this.state.clientAccess
      .filter((a) => a.projectId === projectId)
      .map((a) => this.state.users.get(a.userId))
      .filter((u): u is User => Boolean(u));
  }

  async grantClientAccess(projectId: string, userId: string) {
    if (!this.state.clientAccess.some((a) => a.projectId === projectId && a.userId === userId)) {
      this.state.clientAccess.push({ projectId, userId });
    }
  }

  async revokeClientAccess(projectId: string, userId: string) {
    this.state.clientAccess = this.state.clientAccess.filter((a) => !(a.projectId === projectId && a.userId === userId));
  }

  async getWorkspace(id: string) {
    return this.state.workspaces.get(id);
  }

  async updateWorkspace(id: string, patch: Partial<Omit<Workspace, "id">>) {
    const ws = this.state.workspaces.get(id);
    if (!ws) throw new Error(`Unknown workspace ${id}`);
    const next = { ...ws, ...patch, id };
    this.state.workspaces.set(id, next);
    return next;
  }

  async listProjects(workspaceId: string) {
    return [...this.state.projects.values()].filter((p) => p.workspaceId === workspaceId);
  }

  async getProject(id: string) {
    return this.state.projects.get(id);
  }

  async getProjectByReportToken(token: string) {
    return [...this.state.projects.values()].find((p) => p.reportToken === token);
  }

  async createProject(workspaceId: string, input: ProjectInput) {
    const project: Project = { ...input, id: randomUUID(), workspaceId, reportToken: newToken() };
    this.state.projects.set(project.id, project);
    return project;
  }

  async updateProject(id: string, input: ProjectInput) {
    const existing = this.state.projects.get(id);
    if (!existing) throw new Error(`Unknown project ${id}`);
    const next: Project = {
      ...input,
      id,
      workspaceId: existing.workspaceId,
      reportToken: existing.reportToken,
      shareLinkEnabled: input.shareLinkEnabled ?? existing.shareLinkEnabled,
    };
    this.state.projects.set(id, next);
    return next;
  }

  async deleteProject(id: string) {
    this.state.projects.delete(id);
    this.state.clientAccess = this.state.clientAccess.filter((a) => a.projectId !== id);
    this.state.botHits.delete(id);
    this.state.snapshots = this.state.snapshots.filter((s) => s.projectId !== id);
  }

  async saveRankSnapshot(snapshot: StoredRankSnapshot) {
    this.state.snapshots.push(snapshot);
  }

  async previousRankSnapshot(projectId: string, before: string) {
    return this.state.snapshots
      .filter((s) => s.projectId === projectId && s.takenAt < before)
      .sort((a, b) => b.takenAt.localeCompare(a.takenAt))[0];
  }

  async getCachedAnswer(key: string) {
    return this.state.answers.get(key);
  }

  async putCachedAnswer(key: string, answer: AiAnswer) {
    this.state.answers.set(key, answer);
  }

  async addBotHit(projectId: string, hit: BotHit) {
    if (!this.state.projects.has(projectId)) return false;
    const list = this.state.botHits.get(projectId) ?? [];
    list.push(hit);
    this.state.botHits.set(projectId, list);
    return true;
  }

  async getBotHits(projectId: string, since: string) {
    return (this.state.botHits.get(projectId) ?? []).filter((h) => h.at >= since);
  }
}
