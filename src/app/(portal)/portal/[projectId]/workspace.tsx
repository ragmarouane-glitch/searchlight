import { notFound } from "next/navigation";
import { connection } from "next/server";
import { repo } from "@/lib/data";
import { canViewProject } from "@/lib/auth/access";
import { requireViewer } from "@/lib/auth/session";
import { PrintButton } from "@/components/PrintButton";
import { ProjectShell } from "@/components/workspace/ProjectShell";
import { OverviewView } from "@/components/workspace/OverviewView";
import { SectionView } from "@/components/workspace/SectionView";
import { loadWorkspace } from "@/components/workspace/load";
import { isSection, type SectionId } from "@/components/workspace/nav";

type SP = Record<string, string | string[] | undefined>;

/** A client's own dashboard: one site, read-only, with their agency's branding. */
export async function ClientWorkspace({
  params, searchParams, section,
}: {
  params: Promise<{ projectId: string; section?: string }>;
  searchParams: Promise<SP>;
  section?: SectionId;
}) {
  await connection();
  const viewer = await requireViewer();
  const p = await params;
  const active: SectionId = section ?? (p.section && isSection(p.section) ? p.section : notFound());
  const project = await repo().getProject(p.projectId);
  // Same "not found" answer whether the site doesn't exist or belongs to someone else,
  // so the page reveals nothing about other clients.
  if (!project || !canViewProject(viewer, project)) notFound();

  const [workspace, data] = await Promise.all([repo().getWorkspace(project.workspaceId), loadWorkspace(project, await searchParams)]);
  const brand = workspace?.reportBrandName ?? "Your agency";
  const color = /^#[0-9a-f]{6}$/i.test(workspace?.reportColor ?? "") ? workspace!.reportColor : "#4f46e5";
  const basePath = `/portal/${project.id}`;

  return (
    <ProjectShell
      project={project}
      active={active}
      basePath={basePath}
      accent={color}
      top={
        <div className="mb-4 border-t-4 px-2 pt-3 flex items-center justify-between gap-2" style={{ borderColor: color }}>
          <span className="text-sm font-semibold" style={{ color }}>{brand}</span>
          <PrintButton compact />
        </div>
      }
    >
      {active === "overview" ? (
        <OverviewView report={data.report} overview={data.overview} basePath={basePath} tab={data.tab} />
      ) : (
        <SectionView section={active} report={data.report} overview={data.overview} />
      )}
    </ProjectShell>
  );
}
