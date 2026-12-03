import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { repo } from "@/lib/data";
import { requireStaff } from "@/lib/auth/session";
import { buildReport } from "@/lib/report";
import { Card, pct } from "@/components/ui";

export const metadata = { title: "Dashboard · Searchlight" };

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Client sites</h1>
          <p className="text-slate-600 mt-1">Search and AI visibility for every client, updated daily.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/dashboard/settings" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100">
            Agency settings
          </Link>
          <Link href="/dashboard/new" className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            + Add client
          </Link>
        </div>
      </div>
      <Suspense fallback={<p className="mt-6 text-sm text-slate-500">Loading client data…</p>}>
        <ClientGrid />
      </Suspense>
    </div>
  );
}

async function ClientGrid() {
  await connection();
  const viewer = await requireStaff();
  const projects = await repo().listProjects(viewer.workspaceId);
  const reports = await Promise.all(projects.map(buildReport));
  if (reports.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="font-medium">No clients yet</p>
        <p className="text-sm text-slate-500 mt-1">Add your first client site to start tracking.</p>
      </div>
    );
  }
  return (
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {reports.map((r) => (
          <Link key={r.project.id} href={`/dashboard/${r.project.id}`} className="block hover:-translate-y-0.5 transition">
            <Card>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-semibold">{r.project.name}</div>
                  <div className="text-sm text-slate-500">{r.project.brand.domain} · {r.project.country}</div>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-semibold tabular-nums">{r.score}</div>
                  <div className="text-xs text-slate-500">visibility score</div>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div><dt className="text-slate-500">Search</dt><dd className="font-medium">{pct(r.searchVisibility)}</dd></div>
                <div><dt className="text-slate-500">AI mentions</dt><dd className="font-medium">{pct(r.ai.mentionRate)}</dd></div>
                <div><dt className="text-slate-500">To-dos</dt><dd className="font-medium">{r.actions.length}</dd></div>
              </dl>
            </Card>
          </Link>
        ))}
      </div>
  );
}
