import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getProject } from "@/lib/data/store";
import { buildReport, RUNS_PER_PROMPT } from "@/lib/report";
import { AI_ENGINES, ENGINE_LABELS } from "@/lib/domain/types";
import { Card, Meter, RankChange, ScoreRing, Stat, pct } from "@/components/ui";

export default function ProjectPage(props: PageProps<"/dashboard/[projectId]">) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl px-6 py-8 text-sm text-slate-500">Loading report…</p>}>
      <ProjectReportView params={props.params} />
    </Suspense>
  );
}

async function ProjectReportView({ params }: { params: Promise<{ projectId: string }> }) {
  await connection();
  const { projectId } = await params;
  const project = getProject(projectId);
  if (!project) notFound();
  const r = await buildReport(project);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 space-y-6">
      <div>
        <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-800">← All clients</Link>
        <h1 className="text-2xl font-semibold mt-1">{project.name}</h1>
        <p className="text-slate-500 text-sm">{project.brand.domain} · {project.country} · {project.language.toUpperCase()}</p>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-8">
          <ScoreRing score={r.score} />
          <Stat label="Search visibility" value={pct(r.searchVisibility)} hint={`${r.ranks.length} keywords`} />
          <Stat label="AI mention rate" value={pct(r.ai.mentionRate)} hint={`${r.ai.runs} answers checked`} />
          <Stat label="AI share of voice" value={pct(r.ai.shareOfVoice)} hint={`vs ${project.competitors.length} competitors`} />
          <Stat label="AI crawler visits" value={r.bots.totalCrawls} hint="last 7 days" />
        </div>
      </Card>

      <Card title="This week's actions">
        {r.actions.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing urgent this week.</p>
        ) : (
          <ol className="space-y-3">
            {r.actions.map((a, i) => (
              <li key={i} className="flex gap-3">
                <span className="flex-none w-6 h-6 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold grid place-items-center">{i + 1}</span>
                <div>
                  <div className="font-medium">{a.title}</div>
                  <div className="text-sm text-slate-600">{a.detail}</div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="AI visibility by engine">
          <div className="space-y-3">
            {AI_ENGINES.map((e) => (
              <div key={e}>
                <div className="flex justify-between text-sm mb-1">
                  <span>{ENGINE_LABELS[e]}</span>
                  <span className="text-slate-500">
                    {r.byEngine[e].avgPosition ? `avg. position ${r.byEngine[e].avgPosition!.toFixed(1)}` : "not mentioned"}
                  </span>
                </div>
                <Meter value={r.byEngine[e].mentionRate} label={`${ENGINE_LABELS[e]} mention rate`} />
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-4">Each prompt is asked {RUNS_PER_PROMPT} times per engine, because AI answers vary between runs.</p>
        </Card>

        <Card title="Sources AI cites for competitors, not for you">
          {r.gaps.length === 0 ? (
            <p className="text-sm text-slate-500">No gaps found.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr><th className="font-normal pb-2">Source</th><th className="font-normal pb-2">Recommends</th><th className="font-normal pb-2 text-right">Answers</th></tr>
              </thead>
              <tbody>
                {r.gaps.slice(0, 8).map((g) => (
                  <tr key={g.host} className="border-t border-slate-100">
                    <td className="py-2 font-medium">{g.host}</td>
                    <td className="py-2 text-slate-600">{g.competitors.join(", ")}</td>
                    <td className="py-2 text-right tabular-nums">{g.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <Card title="Tracked prompts">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="font-normal pb-2">Prompt</th>
                {AI_ENGINES.map((e) => <th key={e} className="font-normal pb-2 text-right">{ENGINE_LABELS[e]}</th>)}
              </tr>
            </thead>
            <tbody>
              {r.prompts.map((p) => (
                <tr key={p.prompt} className="border-t border-slate-100">
                  <td className="py-2 pr-4">{p.prompt}</td>
                  {AI_ENGINES.map((e) => (
                    <td key={e} className="py-2 text-right tabular-nums">{pct(p.byEngine[e]?.mentionRate ?? 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500 mt-3">Share of answers that mention {project.brand.name}.</p>
      </Card>

      <Card title="Google rankings (desktop)">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="font-normal pb-2">Keyword</th>
                <th className="font-normal pb-2 text-right">Position</th>
                <th className="font-normal pb-2 text-right">Change</th>
                <th className="font-normal pb-2 text-right">Volume</th>
                <th className="font-normal pb-2 text-right">AI Overview</th>
              </tr>
            </thead>
            <tbody>
              {r.ranks.map((k) => (
                <tr key={k.keyword} className="border-t border-slate-100">
                  <td className="py-2">{k.keyword}</td>
                  <td className="py-2 text-right tabular-nums">{k.position ?? ">100"}</td>
                  <td className="py-2 text-right tabular-nums"><RankChange position={k.position} previous={k.previousPosition} /></td>
                  <td className="py-2 text-right tabular-nums">{k.volume?.toLocaleString("en-US") ?? "–"}</td>
                  <td className="py-2 text-right">{k.hasAiOverview ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="AI crawler visits (7 days)">
          <table className="w-full text-sm">
            <tbody>
              {r.bots.crawlsByBot.map((b) => (
                <tr key={b.token} className="border-t border-slate-100 first:border-0">
                  <td className="py-1.5 font-medium">{b.token}</td>
                  <td className="py-1.5 text-slate-500">{b.owner} · {b.purpose}</td>
                  <td className="py-1.5 text-right tabular-nums">{b.hits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="Visits referred by AI engines (7 days)">
          {r.bots.referralsByEngine.length === 0 ? (
            <p className="text-sm text-slate-500">No AI referrals yet.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {r.bots.referralsByEngine.map((x) => (
                  <tr key={x.engine} className="border-t border-slate-100 first:border-0">
                    <td className="py-1.5 font-medium">{x.engine}</td>
                    <td className="py-1.5 text-right tabular-nums">{x.visits}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}
