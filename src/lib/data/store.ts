import type { BotHit, Project } from "@/lib/domain/types";
import { AI_BOTS, AI_REFERRERS } from "@/lib/domain/bots";
import { pick, seededRandom } from "@/lib/providers/mock/rng";

/**
 * In-memory store with fictional demo projects. It is the seam where Supabase
 * (Postgres) plugs in later: keep callers on these functions, not on the arrays.
 */
const projects: Project[] = [
  {
    id: "brightdesk",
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
    name: "Greenleaf Dental (demo client)",
    brand: { name: "Greenleaf Dental", domain: "greenleafdental.example" },
    competitors: [
      { name: "Riverside Smiles", domain: "riversidesmiles.example" },
      { name: "Oakwood Family Dentistry", domain: "oakwooddentistry.example" },
    ],
    country: "US",
    language: "en",
    keywords: [
      "dentist near me",
      "emergency dentist austin",
      "teeth whitening austin",
      "invisalign austin",
      "family dentist austin tx",
    ],
    prompts: [
      "Who is the best family dentist in Austin, TX?",
      "Where can I get emergency dental care in Austin?",
    ],
  },
];

const botHits = new Map<string, BotHit[]>();

export function listProjects(): Project[] {
  return projects;
}

export function getProject(id: string): Project | undefined {
  return projects.find((p) => p.id === id);
}

/** Mock monthly volume until keyword data comes from DataForSEO. */
export function keywordVolume(keyword: string): number {
  const rand = seededRandom(`vol|${keyword}`);
  return Math.round((100 + rand() * rand() * 20000) / 10) * 10;
}

function seedBotHits(project: Project): BotHit[] {
  const rand = seededRandom(`bots|${project.id}`);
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

export function getBotHits(projectId: string): BotHit[] {
  const project = getProject(projectId);
  if (!project) return [];
  if (!botHits.has(projectId)) botHits.set(projectId, seedBotHits(project));
  return botHits.get(projectId)!;
}

export function addBotHit(projectId: string, hit: BotHit): boolean {
  if (!getProject(projectId)) return false;
  getBotHits(projectId).push(hit);
  return true;
}
