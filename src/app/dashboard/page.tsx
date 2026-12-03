import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { listProjects } from "@/lib/data/store";
import { buildReport } from "@/lib/report";
import { Card, pct } from "@/components/ui";

export const metadata = { title: "Dashboard · Searchlight" };

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-2xl font-semibold">Client sites</h1>
      <p className="text-slate-600 mt-1">Search and AI visibility for every client, updated daily.</p>
      <Suspense fallback={<p className="mt-6 text-sm text-slate-500">Loading client data…</p>}>
        <ClientGrid />
      </Suspense>
    </div>
  );
}

async function ClientGrid() {
  await connection();
  const reports = await Promise.all(listProjects().map(buildReport));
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
