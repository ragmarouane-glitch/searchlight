import type { PositionBuckets } from "@/lib/domain/overview";
import { compact } from "@/lib/domain/overview";
import { VIZ } from "./colors";

const ROWS: { key: keyof PositionBuckets; label: string }[] = [
  { key: "top3", label: "Top 3" },
  { key: "top10", label: "4–10" },
  { key: "top20", label: "11–20" },
  { key: "top50", label: "21–50" },
  { key: "top100", label: "51–100" },
];
const EXTRA: { key: keyof PositionBuckets; label: string }[] = [
  { key: "aiOverview", label: "In AI Overviews" },
  { key: "serpFeatures", label: "Other SERP features" },
];

/** Keywords by Google position. Single series, value at each bar's tip. */
export function PositionBars({ positions }: { positions: PositionBuckets }) {
  const max = Math.max(...ROWS.map((r) => positions[r.key]), ...EXTRA.map((r) => positions[r.key]), 1);
  const row = (r: { key: keyof PositionBuckets; label: string }) => {
    const v = positions[r.key];
    return (
      <div key={r.key} className="group grid grid-cols-[8.5rem_1fr] items-center gap-3 py-1" title={`${r.label}: ${v.toLocaleString("en-US")} keywords`}>
        <span className="text-sm text-slate-600">{r.label}</span>
        <div className="flex items-center gap-2">
          <div
            className="h-4 rounded-r transition-opacity group-hover:opacity-80"
            style={{ width: `${(v / max) * 85}%`, minWidth: v > 0 ? 3 : 0, background: VIZ.series1 }}
          />
          <span className="text-xs tabular-nums text-slate-700">{compact(v)}</span>
        </div>
      </div>
    );
  };
  return (
    <div>
      {ROWS.map(row)}
      <div className="my-2 border-t border-slate-100" />
      {EXTRA.map(row)}
    </div>
  );
}
