import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { repo } from "@/lib/data";
import { canManageProject } from "@/lib/auth/access";
import { requireStaff } from "@/lib/auth/session";
import { ProjectShell } from "@/components/workspace/ProjectShell";
import { OverviewView } from "@/components/workspace/OverviewView";
import { SectionView } from "@/components/workspace/SectionView";
import { loadWorkspace } from "@/components/workspace/load";
import { isSection, type SectionId } from "@/components/workspace/nav";

type SP = Record<string, string | string[] | undefined>;

/** Agency view of one client site. Only staff of the workspace that owns the site get past the check. */
export async function StaffWorkspace({
  params, searchParams, section,
}: {
  params: Promise<{ projectId: string; section?: string }>;
  searchParams: Promise<SP>;
  section?: SectionId;
}) {
  await connection();
  const viewer = await requireStaff();
  const p = await params;
  const active: SectionId = section ?? (p.section && isSection(p.section) ? p.section : notFound());
  const project = await repo().getProject(p.projectId);
  if (!project || !canManageProject(viewer, project)) notFound();
  const data = await loadWorkspace(project, await searchParams);
  const basePath = `/dashboard/${project.id}`;

  return (
    <ProjectShell
      project={project}
      active={active}
      basePath={basePath}
      top={<Link href="/dashboard" className="mb-4 block px-2 text-xs text-slate-500 hover:text-slate-800">← All clients</Link>}
      footerLinks={[
        { href: `/r/${project.reportToken}`, label: "Client report" },
        { href: `${basePath}/settings`, label: "Site settings", id: "settings" },
      ]}
    >
      {active === "overview" ? (
        <OverviewView report={data.report} overview={data.overview} basePath={basePath} tab={data.tab} />
      ) : (
        <SectionView section={active} report={data.report} overview={data.overview} />
      )}
    </ProjectShell>
  );
}
