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

/**
 * The signed-in user's workspace. Until auth exists everyone shares the demo workspace.
 * TODO(auth): read the session and return the user's workspace id.
 */
export async function currentWorkspaceId(): Promise<string> {
  return DEMO_WORKSPACE_ID;
}

/** Mock monthly volume until keyword data comes from DataForSEO. */
export function keywordVolume(keyword: string): number {
  const rand = seededRandom(`vol|${keyword}`);
  return Math.round((100 + rand() * rand() * 20000) / 10) * 10;
}
