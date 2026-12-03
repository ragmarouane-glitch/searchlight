import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { repo } from "@/lib/data";
import { canViewProject } from "@/lib/auth/access";
import { getViewer } from "@/lib/auth/session";
import { buildReport } from "@/lib/report";
import { ReportView } from "@/components/ReportView";
import { PrintButton } from "@/components/PrintButton";

export const metadata: Metadata = {
  title: "Visibility report",
  robots: { index: false, follow: false },
};

/** White-label client report, reached through the project's secret report link. */
export default function ClientReportPage(props: PageProps<"/r/[token]">) {
  return (
    <main className="flex-1 mx-auto w-full max-w-5xl px-6 py-8">
      <Suspense fallback={<p className="text-sm text-slate-500">Loading report…</p>}>
        <ClientReport params={props.params} />
      </Suspense>
    </main>
  );
}

async function ClientReport({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const project = token ? await repo().getProjectByReportToken(token) : undefined;
  // The link works for everyone only when the agency turned the public link on;
  // otherwise only signed-in people with access to this site can open it.
  if (!project || !(project.shareLinkEnabled || canViewProject(await getViewer(), project))) notFound();
  const [workspace, report] = await Promise.all([repo().getWorkspace(project.workspaceId), buildReport(project)]);
  const brand = workspace?.reportBrandName ?? "Your agency";
  const color = /^#[0-9a-f]{6}$/i.test(workspace?.reportColor ?? "") ? workspace!.reportColor : "#4f46e5";
  const date = new Date(report.generatedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <>
      <header className="mb-8 border-t-4 pt-6 flex flex-wrap items-start justify-between gap-4" style={{ borderColor: color }}>
        <div>
          <div className="text-sm font-semibold" style={{ color }}>{brand}</div>
          <h1 className="text-3xl font-semibold mt-1">Search & AI visibility report</h1>
          <p className="text-slate-600 mt-1">{project.brand.name} · {project.brand.domain} · {date}</p>
        </div>
        <PrintButton />
      </header>
      <ReportView report={report} />
      <footer className="mt-10 text-center text-xs text-slate-500">Prepared by {brand}</footer>
    </>
  );
}
