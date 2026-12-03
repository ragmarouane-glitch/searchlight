"use client";

import { useState } from "react";
import type { CountryRow } from "@/lib/domain/overview";
import { compact } from "@/lib/domain/overview";
import { VIZ } from "./colors";

/** Distribution by country, switchable between AI search and Google search. */
export function CountryDistribution({ rows, limit = 6 }: { rows: CountryRow[]; limit?: number }) {
  const [mode, setMode] = useState<"ai" | "google">("ai");
  const sorted = [...rows].sort((a, b) => (mode === "ai" ? b.aiMentions - a.aiMentions : b.organicTraffic - a.organicTraffic)).slice(0, limit);
  const maxShare = Math.max(...sorted.map((r) => (mode === "ai" ? r.aiVisibility : r.trafficShare)), 0.0001);

  return (
    <div>
      <div role="tablist" aria-label="Search type" className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs mb-4">
        {(["ai", "google"] as const).map((m) => (
          <button
            key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
            className={`rounded-md px-3 py-1 ${mode === m ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
          >
            {m === "ai" ? "AI search" : "Google search"}
          </button>
        ))}
      </div>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-slate-500">
          <tr>
            <th className="font-normal pb-2">Country</th>
            <th className="font-normal pb-2 w-2/5">{mode === "ai" ? "AI visibility" : "Traffic share"}</th>
            <th className="font-normal pb-2 text-right">{mode === "ai" ? "Mentions" : "Traffic"}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const share = mode === "ai" ? r.aiVisibility : r.trafficShare;
            return (
              <tr key={r.country} className="border-t border-slate-100" title={`${r.name}: ${Math.round(share * 100)}%`}>
                <td className="py-2 pr-2">
                  <span className="inline-block w-7 text-xs font-semibold text-slate-500">{r.country}</span>
                  {r.name}
                  {mode === "ai" && !r.measured && <span className="ml-1 text-xs text-slate-400" title="Estimate: prompts are not tracked in this country yet">est.</span>}
                </td>
                <td className="py-2 pr-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 rounded-full" style={{ background: VIZ.track }}>
                      <div className="h-2 rounded-full" style={{ width: `${(share / maxShare) * 100}%`, minWidth: share > 0 ? 4 : 0, background: VIZ.series1 }} />
                    </div>
                    <span className="w-9 text-right text-xs tabular-nums text-slate-600">{Math.round(share * 100)}%</span>
                  </div>
                </td>
                <td className="py-2 text-right tabular-nums">{mode === "ai" ? r.aiMentions : compact(r.organicTraffic)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
