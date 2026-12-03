import { MemoryRepository, DEMO_WORKSPACE_ID } from "./memory";
import type { Repository } from "./repository";
import { seededRandom } from "@/lib/providers/mock/rng";

export type { Repository, ProjectInput } from "./repository";
export { DEMO_WORKSPACE_ID };

// Keep one repository per server process, and survive dev hot reloads.
const globalForRepo = globalThis as unknown as { __searchlightRepo?: Repository };

export function repo(): Repository {
  globalForRepo.__searchlightRepo ??= new MemoryRepository();
  return globalForRepo.__searchlightRepo;
}

/** Mock monthly volume until keyword data comes from DataForSEO. */
export function keywordVolume(keyword: string): number {
  const rand = seededRandom(`vol|${keyword}`);
  return Math.round((100 + rand() * rand() * 20000) / 10) * 10;
}
