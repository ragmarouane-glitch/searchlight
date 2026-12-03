import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { repo } from "@/lib/data";
import { canManageProject } from "@/lib/auth/access";
import { requireStaff } from "@/lib/auth/session";
import { buildReport } from "@/lib/report";
import { ReportView } from "@/components/ReportView";

export default function ProjectPage(props: PageProps<"/dashboard/[projectId]">) {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <Suspense fallback={<p className="text-sm text-slate-500">Loading report…</p>}>
        <ProjectReportView params={props.params} />
      </Suspense>
    </div>
  );
}

async function ProjectReportView({ params }: { params: Promise<{ projectId: string }> }) {
  await connection();
  const viewer = await requireStaff();
  const { projectId } = await params;
  const project = await repo().getProject(projectId);
  if (!project || !canManageProject(viewer, project)) notFound();
  const report = await buildReport(project);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-800">← All clients</Link>
          <h1 className="text-2xl font-semibold mt-1">{project.name}</h1>
          <p className="text-slate-500 text-sm">{project.brand.domain} · {project.country} · {project.language.toUpperCase()}</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/r/${project.reportToken}`} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Client report
          </Link>
          <Link href={`/dashboard/${project.id}/settings`} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100">
            Edit
          </Link>
        </div>
      </div>
      <ReportView report={report} />
    </>
  );
}
