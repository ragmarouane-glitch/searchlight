import { compact } from "@/lib/domain/overview";
import type { DomainOverview } from "@/lib/overview";
import { referringDomains } from "@/lib/overview";
import type { ProjectReport } from "@/lib/report";
import { PositionBars } from "@/components/charts/PositionBars";
import { Delta, ShareBar } from "@/components/charts/primitives";
import { ActionsCard, BotsCards, EngineCard, GapsCard, PromptsCard, RanksCard, ScoreSummary } from "@/components/ReportView";
import { Card, pct } from "@/components/ui";
import { PanelTitle, SourcesTable } from "./OverviewView";
import { sectionLabel, type SectionId } from "./nav";

/** Every section except the overview. */
export async function SectionView({ section, report, overview }: { section: Exclude<SectionId, "overview">; report: ProjectReport; overview: DomainOverview }) {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{sectionLabel(section)}</h1>
      {await body(section, report, overview)}
    </div>
  );
}

async function body(section: Exclude<SectionId, "overview">, report: ProjectReport, o: DomainOverview) {
  switch (section) {
    case "ai":
      return (
        <>
          <ScoreSummary report={report} />
          <div className="grid gap-6 lg:grid-cols-2">
            <EngineCard report={report} />
            <Card><PanelTitle title="Top cited sources" /><SourcesTable report={report} /></Card>
          </div>
          <PromptsCard report={report} />
        </>
      );
    case "rankings":
      return (
        <>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <RanksCard report={report} />
            <Card><PanelTitle title="All organic keywords by position" note="Whole domain" /><PositionBars positions={o.metrics.positions} /></Card>
          </div>
        </>
      );
    case "crawlers":
      return <BotsCards report={report} />;
    case "competitors":
      return (
        <Card>
          <PanelTitle title="Who AI recommends" note={`${report.ai.runs} answers across all engines`} />
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr><th className="font-normal pb-2">Brand</th><th className="font-normal pb-2 w-2/5">Share of voice</th><th className="font-normal pb-2 text-right">Mention rate</th><th className="font-normal pb-2 text-right">Avg. position</th></tr>
            </thead>
            <tbody>
              {report.leaderboard.map((b) => (
                <tr key={b.name} className={`border-t border-slate-100 ${b.isClient ? "bg-slate-50 font-medium" : ""}`}>
                  <td className="py-2 px-1">{b.name} <span className="text-xs font-normal text-slate-500">{b.domain}</span>{b.isClient && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">You</span>}</td>
                  <td className="py-2 pr-3"><div className="flex items-center gap-2"><div className="flex-1"><ShareBar value={b.shareOfVoice} label={`${b.name} share of voice`} /></div><span className="w-9 text-right text-xs tabular-nums text-slate-600">{pct(b.shareOfVoice)}</span></div></td>
                  <td className="py-2 text-right tabular-nums">{pct(b.mentionRate)}</td>
                  <td className="py-2 text-right tabular-nums">{b.avgPosition ? b.avgPosition.toFixed(1) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      );
    case "gaps":
      return (
        <>
          <GapsCard report={report} limit={50} />
          <ActionsCard report={report} />
        </>
      );
    case "backlinks": {
      const m = o.metrics;
      const domains = await referringDomains(report.project);
      return (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card><div className="text-xs text-slate-500">Authority score</div><div className="text-2xl font-semibold mt-1">{m.authority}</div><div className="mt-2"><ShareBar value={m.authority / 100} label="Authority score" /></div></Card>
            <Card><div className="text-xs text-slate-500">Referring domains</div><div className="mt-1 flex items-baseline gap-2"><span className="text-2xl font-semibold">{compact(m.referringDomains)}</span><Delta value={m.referringDomainsChange} /></div></Card>
            <Card><div className="text-xs text-slate-500">Backlinks</div><div className="mt-1 flex items-baseline gap-2"><span className="text-2xl font-semibold">{compact(m.backlinks)}</span><Delta value={m.backlinksChange} /></div></Card>
          </div>
          <Card>
            <PanelTitle title="Top referring domains" />
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500"><tr><th className="font-normal pb-2">Domain</th><th className="font-normal pb-2 text-right">Authority</th><th className="font-normal pb-2 text-right">Backlinks</th><th className="font-normal pb-2 text-right">First seen</th></tr></thead>
              <tbody className="tabular-nums">
                {domains.map((d) => (
                  <tr key={d.domain} className="border-t border-slate-100">
                    <td className="py-2 font-medium">{d.domain}</td>
                    <td className="py-2 text-right">{d.authority}</td>
                    <td className="py-2 text-right">{d.backlinks}</td>
                    <td className="py-2 text-right text-slate-500">{new Date(`${d.firstSeen}T00:00:00Z`).toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      );
    }
    case "keywords":
      return <ComingSoon text="Find the questions and keywords people search and ask AI about in your niche, with volume, difficulty and whether an AI Overview shows. Turns on with the DataForSEO Labs connection." />;
    case "content":
      return <ComingSoon text="Briefs for new pages built from what ranks and what AI engines cite: headings to cover, questions to answer, and sources to earn a mention on." />;
  }
}

function ComingSoon({ text }: { text: string }) {
  return (
    <Card>
      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">Coming soon</span>
      <p className="mt-3 max-w-2xl text-slate-600">{text}</p>
    </Card>
  );
}
