"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TrafficPoint } from "@/lib/domain/overview";
import { compact } from "@/lib/domain/overview";
import { VIZ } from "./colors";

const RANGES = [
  { id: "6M", months: 6 },
  { id: "1Y", months: 12 },
  { id: "2Y", months: 24 },
  { id: "All", months: Infinity },
] as const;

const H = 240;
const PAD = { top: 16, right: 92, bottom: 28, left: 48 };

function niceMax(v: number): { max: number; step: number } {
  if (v <= 0) return { max: 4, step: 1 };
  const raw = v / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return { max: Math.ceil(v / step) * step, step };
}

function monthLabel(iso: string, withYear: boolean): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const m = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return withYear ? `${m} ${String(d.getUTCFullYear()).slice(2)}` : m;
}

/** Monthly organic and paid traffic. One axis (both are visits), crosshair tooltip, table view. */
export function TrafficChart({ history }: { history: TrafficPoint[] }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("1Y");
  const [showTable, setShowTable] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [width, setWidth] = useState(640);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const months = RANGES.find((r) => r.id === range)!.months;
  const data = useMemo(() => history.slice(-Math.min(months, history.length)), [history, months]);
  const hasPaid = data.some((d) => d.paid > 0);
  const { max, step } = niceMax(Math.max(...data.map((d) => Math.max(d.organic, d.paid))));

  const iw = width - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const line = (key: "organic" | "paid") => data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join("");
  const area = `${line("organic")}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;

  const ticks: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) ticks.push(v);
  const labelEvery = Math.ceil(data.length / Math.max(2, Math.floor(iw / 70)));
  const last = data[data.length - 1];
  const endGap = Math.abs(y(last.organic) - y(last.paid));
  const directLabels = !hasPaid || endGap >= 16;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * iw;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round((px / iw) * (data.length - 1)))));
  }

  const h = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-4 text-xs text-slate-600" aria-label="Legend">
          <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 rounded" style={{ background: VIZ.series1 }} />Organic traffic</span>
          {hasPaid ? (
            <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 rounded" style={{ background: VIZ.series2 }} />Paid traffic</span>
          ) : (
            <span className="text-slate-400">No paid traffic in this period</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Time range" className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs">
            {RANGES.map((r) => (
              <button
                key={r.id} role="tab" aria-selected={range === r.id} onClick={() => setRange(r.id)}
                className={`rounded-md px-2.5 py-1 ${range === r.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {r.id}
              </button>
            ))}
          </div>
          <button onClick={() => setShowTable((s) => !s)} className="text-xs text-slate-600 underline-offset-2 hover:underline">
            {showTable ? "Show chart" : "Show table"}
          </button>
        </div>
      </div>

      {showTable ? (
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-left text-slate-500 sticky top-0 bg-white">
              <tr><th className="font-normal py-1">Month</th><th className="font-normal py-1 text-right">Organic</th><th className="font-normal py-1 text-right">Paid</th></tr>
            </thead>
            <tbody>
              {[...data].reverse().map((d) => (
                <tr key={d.month} className="border-t border-slate-100">
                  <td className="py-1">{monthLabel(d.month, true)}</td>
                  <td className="py-1 text-right">{d.organic.toLocaleString("en-US")}</td>
                  <td className="py-1 text-right">{d.paid.toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={box} className="relative">
          <svg width={width} height={H} role="img" aria-label={`Organic traffic over the last ${data.length} months, now ${compact(last.organic)} visits a month`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={PAD.left + iw} y1={y(t)} y2={y(t)} stroke={t === 0 ? VIZ.axis : VIZ.grid} strokeWidth="1" />
                <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fill={VIZ.ink2} style={{ fontSize: 11, fontVariantNumeric: "tabular-nums" }}>{compact(t)}</text>
              </g>
            ))}
            {data.map((d, i) =>
              i % labelEvery === 0 || i === data.length - 1 ? (
                <text key={d.month} x={x(i)} y={H - 8} textAnchor="middle" fill={VIZ.ink2} style={{ fontSize: 11 }}>
                  {monthLabel(d.month, i === 0 || d.month.slice(5, 7) === "01")}
                </text>
              ) : null,
            )}
            <path d={area} fill={VIZ.series1} opacity="0.1" />
            {hasPaid && <path d={line("paid")} fill="none" stroke={VIZ.series2} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />}
            <path d={line("organic")} fill="none" stroke={VIZ.series1} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />

            {/* End markers and direct labels */}
            <circle cx={x(data.length - 1)} cy={y(last.organic)} r="4" fill={VIZ.series1} stroke="#fff" strokeWidth="2" />
            {hasPaid && <circle cx={x(data.length - 1)} cy={y(last.paid)} r="4" fill={VIZ.series2} stroke="#fff" strokeWidth="2" />}
            {directLabels && (
              <>
                <text x={x(data.length - 1) + 10} y={y(last.organic) + 4} fill={VIZ.ink} style={{ fontSize: 12, fontWeight: 600 }}>{compact(last.organic)} <tspan fill={VIZ.ink2} fontWeight="400">organic</tspan></text>
                {hasPaid && <text x={x(data.length - 1) + 10} y={y(last.paid) + 4} fill={VIZ.ink} style={{ fontSize: 12, fontWeight: 600 }}>{compact(last.paid)} <tspan fill={VIZ.ink2} fontWeight="400">paid</tspan></text>}
              </>
            )}

            {h && hover !== null && (
              <g pointerEvents="none">
                <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} stroke={VIZ.axis} strokeWidth="1" />
                <circle cx={x(hover)} cy={y(h.organic)} r="4" fill={VIZ.series1} stroke="#fff" strokeWidth="2" />
                {hasPaid && <circle cx={x(hover)} cy={y(h.paid)} r="4" fill={VIZ.series2} stroke="#fff" strokeWidth="2" />}
              </g>
            )}
            <rect
              x={PAD.left} y={PAD.top} width={iw} height={ih} fill="transparent"
              onPointerMove={onMove} onPointerLeave={() => setHover(null)}
            />
          </svg>
          {h && hover !== null && (
            <div
              className="pointer-events-none absolute z-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md"
              style={{ left: Math.min(x(hover) + 12, width - 150), top: PAD.top }}
            >
              <div className="text-slate-500 mb-1">{monthLabel(h.month, true)}</div>
              <div className="flex items-center gap-2"><span className="inline-block h-0.5 w-3 rounded" style={{ background: VIZ.series1 }} /><b className="tabular-nums">{h.organic.toLocaleString("en-US")}</b><span className="text-slate-500">organic</span></div>
              {hasPaid && <div className="flex items-center gap-2"><span className="inline-block h-0.5 w-3 rounded" style={{ background: VIZ.series2 }} /><b className="tabular-nums">{h.paid.toLocaleString("en-US")}</b><span className="text-slate-500">paid</span></div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
