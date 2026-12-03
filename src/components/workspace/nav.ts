export const SECTION_IDS = [
  "overview", "ai", "rankings", "crawlers", "competitors", "gaps", "keywords", "content", "backlinks",
] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export function isSection(s: string): s is SectionId {
  return (SECTION_IDS as readonly string[]).includes(s) && s !== "overview";
}

export interface NavItem {
  id: SectionId;
  label: string;
  soon?: boolean;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Site performance",
    items: [
      { id: "overview", label: "Domain overview" },
      { id: "ai", label: "AI visibility" },
      { id: "rankings", label: "Position tracking" },
      { id: "crawlers", label: "AI crawlers & referrals" },
    ],
  },
  {
    label: "Competitive analysis",
    items: [
      { id: "competitors", label: "AI share of voice" },
      { id: "gaps", label: "Source gaps" },
    ],
  },
  { label: "Keyword research", items: [{ id: "keywords", label: "Keyword ideas", soon: true }] },
  { label: "Content", items: [{ id: "content", label: "Content briefs", soon: true }] },
  { label: "Link building", items: [{ id: "backlinks", label: "Backlinks" }] },
];

export function sectionHref(basePath: string, id: SectionId): string {
  return id === "overview" ? basePath : `${basePath}/${id}`;
}

export function sectionLabel(id: SectionId): string {
  for (const g of NAV_GROUPS) for (const i of g.items) if (i.id === id) return i.label;
  return id;
}
