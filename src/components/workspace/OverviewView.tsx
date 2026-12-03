import Link from "next/link";
import type { ReactNode } from "react";
import { compact, rankedKeywords } from "@/lib/domain/overview";
import { ENGINE_LABELS } from "@/lib/domain/types";
import type { DomainOverview } from "@/lib/overview";
import type { ProjectReport } from "@/lib/report";
import { CountryDistribution } from "@/components/charts/CountryDistribution";
import { PositionBars } from "@/components/charts/PositionBars";
import { TrafficChart } from "@/components/charts/TrafficChart";
import { Delta, Gauge, ShareBar, Sparkline } from "@/components/charts/primitives";
import { ActionsCard } from "@/components/ReportView";
import { Card, pct } from "@/components/ui";

export type OverviewTab = "overview" | "countries";

interface Props {
  report: ProjectReport;
  overview: DomainOverview;
  basePath: string;
  tab: OverviewTab;
}

function hrefWith(basePath: string, o: DomainOverview, tab: OverviewTab, patch: Partial<{ country: string; device: string; view: string }>): string {
  const p = new URLSearchParams();
  const country = patch.country ?? o.scope;
  const device = patch.device ?? o.device;
  const view = patch.view ?? tab;
  if (country !== "WW") p.set("country", country);
  if (device !== "desktop") p.set("device", device);
  if (view !== "overview") p.set("view", view);
  const qs = p.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Domain overview: AI search and Google search at a glance, per country and device. */
export function OverviewView({ report, overview: o, basePath, tab }: Props) {
  const project = report.project;
  const m = o.metrics;
  const homeName = o.countries.find((c) => c.country === project.country)?.name ?? project.country;

  // Worldwide, then the biggest markets, always including the project's own.
  const tabs = ["WW", ...o.countries.slice(0, 5).map((c) => c.country)];
  if (!tabs.includes(project.country)) tabs.splice(1, 0, project.country);
  if (o.scope !== "WW" && !tabs.includes(o.scope)) tabs.push(o.scope);

  const month = new Date().toLocaleString("en-US", { month: "long", year: "numeric" });
  const traffic12 = m.history.slice(-12);
  // Worldwide: how much the biggest market weighs. One country: its share of worldwide traffic.
  const scopeRow = o.scope === "WW" ? o.countries[0] : o.countries.find((c) => c.country === o.scope);
  const scopeShare = scopeRow?.trafficShare ?? 0;
  const shareLabel = o.scope === "WW" ? `Top market: ${scopeRow?.name ?? "–"}` : "Share of worldwide traffic";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          Domain overview: <span className="text-slate-500 font-normal">{project.brand.domain}</span>
        </h1>
        {/* Filters: one row, above everything they scope */}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-white p-0.5 text-sm" role="tablist" aria-label="Country">
            {tabs.map((c) => (
              <Link
                key={c} role="tab" aria-selected={o.scope === c} href={hrefWith(basePath, o, tab, { country: c })}
                className={`rounded-md px-3 py-1 ${o.scope === c ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {c === "WW" ? "Worldwide" : c === "GB" ? "UK" : c}
              </Link>
            ))}
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm" role="tablist" aria-label="Device">
            {(["desktop", "mobile"] as const).map((d) => (
              <Link
                key={d} role="tab" aria-selected={o.device === d} href={hrefWith(basePath, o, tab, { device: d })}
                className={`rounded-md px-3 py-1 capitalize ${o.device === d ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {d}
              </Link>
            ))}
          </div>
          <span className="text-sm text-slate-500">{month}</span>
        </div>
        <div className="mt-4 flex gap-6 border-b border-slate-200 text-sm">
          {([["overview", "Overview"], ["countries", "Compare countries"]] as const).map(([id, label]) => (
            <Link
              key={id} href={hrefWith(basePath, o, tab, { view: id })}
              className={`-mb-px border-b-2 pb-2 ${tab === id ? "border-slate-900 font-medium text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      {tab === "countries" ? (
        <CompareCountries o={o} />
      ) : (
        <>
          <div className="grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            {/* AI search */}
            <Card>
              <PanelTitle title="AI search" note={`Tracked prompts · ${homeName}`} />
              <div className="flex flex-wrap items-center gap-6">
                <div className="text-center">
                  <Gauge value={o.ai.score} label="AI visibility score" />
                  <div className="text-xs text-slate-500 -mt-1">AI visibility score</div>
                </div>
                <div className="flex gap-8">
                  <MiniStat label="Mentions" value={o.ai.mentions.toLocaleString("en-US")} hint={`in ${report.ai.runs} answers`} />
                  <MiniStat label="Cited pages" value={o.ai.citedPages.toLocaleString("en-US")} hint="answers linking to you" />
                </div>
              </div>
              <table className="mt-4 w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr><th className="font-normal pb-2">Engine</th><th className="font-normal pb-2 w-1/3">Mention rate</th><th className="font-normal pb-2 text-right">Mentions</th><th className="font-normal pb-2 text-right">Cited</th></tr>
                </thead>
                <tbody>
                  {o.ai.engines.map((e) => (
                    <tr key={e.engine} className="border-t border-slate-100">
                      <td className="py-2">{ENGINE_LABELS[e.engine]}</td>
                      <td className="py-2 pr-3"><ShareBar value={e.answers ? e.mentions / e.answers : 0} label={`${ENGINE_LABELS[e.engine]} mention rate`} /></td>
                      <td className="py-2 text-right tabular-nums">{e.mentions}</td>
                      <td className="py-2 text-right tabular-nums">{e.citedPages}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>

            {/* Google search */}
            <Card>
              <PanelTitle title="SEO" note={`${o.scope === "WW" ? "Worldwide" : (o.countries.find((c) => c.country === o.scope)?.name ?? o.scope)} · ${o.device}`} />
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-100 bg-slate-100 sm:grid-cols-3">
                <Tile label="Authority score" value={String(m.authority)} extra={<div className="mt-2 w-24"><ShareBar value={m.authority / 100} label="Authority score" /></div>} />
                <Tile label="Organic traffic" value={compact(m.organicTraffic)} delta={m.organicTrafficChange} extra={<Sparkline values={traffic12.map((t) => t.organic)} label="Organic traffic, last 12 months" />} />
                <Tile label="Paid traffic" value={compact(m.paidTraffic)} delta={m.paidTraffic ? m.paidTrafficChange : undefined} extra={m.paidTraffic ? <Sparkline values={traffic12.map((t) => t.paid)} label="Paid traffic, last 12 months" /> : <div className="text-xs text-slate-400 mt-1">No ads found</div>} />
                <Tile label="Organic keywords" value={compact(m.organicKeywords)} delta={m.organicKeywordsChange} />
                <Tile label="Referring domains" value={compact(m.referringDomains)} delta={m.referringDomainsChange} />
                <Tile label="Backlinks" value={compact(m.backlinks)} delta={m.backlinksChange} />
                <Tile label={shareLabel} value={pct(scopeShare)} extra={<div className="mt-2 w-24"><ShareBar value={scopeShare} label={shareLabel} /></div>} />
                <Tile label="Keywords in top 3" value={compact(m.positions.top3)} extra={<div className="text-xs text-slate-400 mt-1">{pct(m.organicKeywords ? m.positions.top3 / m.organicKeywords : 0)} of all keywords</div>} />
                <Tile label="In AI Overviews" value={compact(m.positions.aiOverview)} extra={<div className="text-xs text-slate-400 mt-1">keywords where Google&apos;s AI shows you</div>} />
              </div>
              <p className="mt-3 text-xs text-slate-500">Monthly estimates; changes are vs last month. Paid keywords: {compact(m.paidKeywords)}.</p>
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <PanelTitle title="Distribution by country" />
              <CountryDistribution rows={o.countries} />
            </Card>
            <Card>
              <PanelTitle title="Top cited sources" note="Sites AI engines link to for your prompts" />
              <SourcesTable report={report} limit={7} />
            </Card>
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <Card>
              <PanelTitle title="Traffic" note="Visits per month" />
              <TrafficChart history={m.history} />
            </Card>
            <Card>
              <PanelTitle title="Organic keywords by position" note={`${compact(rankedKeywords(m.positions))} keywords in the top 100`} />
              <PositionBars positions={m.positions} />
            </Card>
          </div>

          <ActionsCard report={report} />
        </>
      )}
    </div>
  );
}

export function SourcesTable({ report, limit }: { report: ProjectReport; limit?: number }) {
  const rows = limit ? report.sources.slice(0, limit) : report.sources;
  if (rows.length === 0) return <p className="text-sm text-slate-500">No citations yet.</p>;
  const max = Math.max(...rows.map((s) => s.share), 0.0001);
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-xs text-slate-500">
        <tr><th className="font-normal pb-2">Source</th><th className="font-normal pb-2 w-1/3">Share of answers</th><th className="font-normal pb-2 text-right">Answers</th></tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.host} className="border-t border-slate-100">
            <td className="py-2 pr-2">
              <span className="font-medium">{s.host}</span>
              {s.owner && (
                <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-medium ${s.owner === "you" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                  {s.owner === "you" ? "Your site" : s.owner}
                </span>
              )}
            </td>
            <td className="py-2 pr-3">
              <div className="flex items-center gap-2">
                <div className="flex-1"><ShareBar value={s.share / max} label={`${s.host} share of answers`} /></div>
                <span className="w-9 text-right text-xs tabular-nums text-slate-600">{pct(s.share)}</span>
              </div>
            </td>
            <td className="py-2 text-right tabular-nums">{s.answers}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CompareCountries({ o }: { o: DomainOverview }) {
  return (
    <Card>
      <PanelTitle title="Compare countries" note={`All markets · ${o.device}`} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-slate-500">
            <tr>
              <th className="font-normal pb-2">Country</th>
              <th className="font-normal pb-2 text-right">Organic traffic</th>
              <th className="font-normal pb-2 w-1/5">Traffic share</th>
              <th className="font-normal pb-2 text-right">Keywords</th>
              <th className="font-normal pb-2 w-1/5">AI visibility</th>
              <th className="font-normal pb-2 text-right">AI mentions</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {o.countries.map((c) => (
              <tr key={c.country} className="border-t border-slate-100">
                <td className="py-2"><span className="inline-block w-7 text-xs font-semibold text-slate-500">{c.country}</span>{c.name}</td>
                <td className="py-2 text-right">{c.organicTraffic.toLocaleString("en-US")}</td>
                <td className="py-2 px-3"><div className="flex items-center gap-2"><div className="flex-1"><ShareBar value={c.trafficShare} label={`${c.name} traffic share`} /></div><span className="w-9 text-right text-xs text-slate-600">{pct(c.trafficShare)}</span></div></td>
                <td className="py-2 text-right">{c.organicKeywords.toLocaleString("en-US")}</td>
                <td className="py-2 px-3"><div className="flex items-center gap-2"><div className="flex-1"><ShareBar value={c.aiVisibility} label={`${c.name} AI visibility`} /></div><span className="w-9 text-right text-xs text-slate-600">{pct(c.aiVisibility)}</span></div></td>
                <td className="py-2 text-right">{c.aiMentions}{!c.measured && <span className="ml-1 text-xs text-slate-400">est.</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-slate-500">AI numbers marked “est.” are estimates until prompts are tracked in that country.</p>
    </Card>
  );
}

export function PanelTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {note && <span className="text-xs text-slate-500">{note}</span>}
    </div>
  );
}

function MiniStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
      {hint && <div className="text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

function Tile({ label, value, delta, extra }: { label: string; value: string; delta?: number; extra?: ReactNode }) {
  return (
    <div className="bg-white p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-2">
        <span className="text-xl font-semibold">{value}</span>
        {delta !== undefined && <Delta value={delta} />}
      </div>
      {extra && <div className="mt-1">{extra}</div>}
    </div>
  );
}
