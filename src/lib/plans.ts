import type { PlanId } from "@/lib/domain/types";

export interface Plan {
  id: PlanId;
  name: string;
  priceUsd: number;
  clientSites: number;
  trackedKeywords: number;
  aiPrompts: number;
  whiteLabel: boolean;
  blurb: string;
}

/** Draft pricing from the plan doc; limits are enforced when projects are created. */
export const PLANS: Plan[] = [
  { id: "freelancer", name: "Freelancer", priceUsd: 49, clientSites: 3, trackedKeywords: 300, aiPrompts: 25, whiteLabel: false, blurb: "For consultants and small businesses tracking a few sites." },
  { id: "agency", name: "Agency", priceUsd: 149, clientSites: 15, trackedKeywords: 1000, aiPrompts: 100, whiteLabel: true, blurb: "For agencies reporting to a portfolio of clients." },
  { id: "agency_pro", name: "Agency Pro", priceUsd: 299, clientSites: 40, trackedKeywords: 3000, aiPrompts: 300, whiteLabel: true, blurb: "For larger agencies with many clients and markets." },
];

export function getPlan(id: PlanId): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}
