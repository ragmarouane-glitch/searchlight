import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { repo } from "@/lib/data";
import { canViewProject } from "@/lib/auth/access";
import { requireViewer } from "@/lib/auth/session";
import { buildReport } from "@/lib/report";
import { ReportView } from "@/components/ReportView";
import { PrintButton } from "@/components/PrintButton";

export const metadata = { title: "Your dashboard", robots: { index: false, follow: false } };

/** A client's own dashboard: one site, read-only, with their agency's branding. */
export default function ClientDashboardPage(props: PageProps<"/portal/[projectId]">) {
  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <Suspense fallback={<p className="text-sm text-slate-500">Loading your dashboard…</p>}>
        <ClientDashboard params={props.params} />
      </Suspense>
    </div>
  );
}

async function ClientDashboard({ params }: { params: Promise<{ projectId: string }> }) {
  await connection();
  const viewer = await requireViewer();
  const { projectId } = await params;
  const project = await repo().getProject(projectId);
  // Same "not found" answer whether the site doesn't exist or belongs to someone else,
  // so the page reveals nothing about other clients.
  if (!project || !canViewProject(viewer, project)) notFound();

  const [workspace, report] = await Promise.all([repo().getWorkspace(project.workspaceId), buildReport(project)]);
  const brand = workspace?.reportBrandName ?? "Your agency";
  const color = /^#[0-9a-f]{6}$/i.test(workspace?.reportColor ?? "") ? workspace!.reportColor : "#4f46e5";

  return (
    <>
      <header className="mb-8 border-t-4 pt-6 flex flex-wrap items-start justify-between gap-4" style={{ borderColor: color }}>
        <div>
          <div className="text-sm font-semibold" style={{ color }}>{brand}</div>
          <h1 className="text-3xl font-semibold mt-1">{project.brand.name}</h1>
          <p className="text-slate-600 mt-1">{project.brand.domain} · Search & AI visibility</p>
        </div>
        <PrintButton />
      </header>
      <ReportView report={report} />
    </>
  );
}
