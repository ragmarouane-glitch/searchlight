import { VIZ } from "./colors";

/** Half-circle meter for a 0..100 score. The page's one hero figure sits inside it. */
export function Gauge({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  const r = 70;
  const len = Math.PI * r;
  return (
    <svg viewBox="0 0 180 114" className="w-48" role="meter" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <path d="M20 94 A70 70 0 0 1 160 94" fill="none" stroke={VIZ.track} strokeWidth="14" strokeLinecap="round" />
      <path
        d="M20 94 A70 70 0 0 1 160 94" fill="none" stroke={VIZ.series1} strokeWidth="14" strokeLinecap="round"
        strokeDasharray={`${(v / 100) * len} ${len}`}
      />
      <text x="90" y="86" textAnchor="middle" fill={VIZ.ink} style={{ fontSize: 44, fontWeight: 600 }}>{v}</text>
      <text x="20" y="112" textAnchor="middle" fill={VIZ.ink2} style={{ fontSize: 10 }}>0</text>
      <text x="160" y="112" textAnchor="middle" fill={VIZ.ink2} style={{ fontSize: 10 }}>100</text>
    </svg>
  );
}

/** 12-point trend line: history in the muted hue, the current month in the accent. */
export function Sparkline({ values, label }: { values: number[]; label: string }) {
  const w = 96;
  const h = 28;
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 8) + 4, h - 4 - ((v - min) / span) * (h - 8)] as const);
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img" aria-label={label}>
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={VIZ.muted} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="4" fill={VIZ.series1} stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

/** Signed % change vs last month. Up is good for every metric on the overview. */
export function Delta({ value, suffix = "" }: { value: number; suffix?: string }) {
  if (!Number.isFinite(value) || Math.abs(value) < 0.0005) return <span className="text-xs text-slate-500">0%{suffix}</span>;
  const up = value > 0;
  return (
    <span className="text-xs font-medium" style={{ color: up ? VIZ.up : VIZ.down }}>
      <span aria-hidden>{up ? "▲" : "▼"}</span> {up ? "+" : "−"}{Math.abs(value * 100).toFixed(1)}%{suffix}
      <span className="sr-only">{up ? " increase" : " decrease"}</span>
    </span>
  );
}

/** Thin horizontal bar (meter) for a 0..1 share, with the track as a lighter step of the same hue. */
export function ShareBar({ value, label, color = VIZ.series1 }: { value: number; label: string; color?: string }) {
  const w = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="h-2 w-full rounded-full" style={{ background: VIZ.track }} role="meter" aria-label={label} aria-valuenow={Math.round(w)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-2 rounded-full" style={{ width: `${w}%`, background: color, minWidth: w > 0 ? 4 : 0 }} />
    </div>
  );
}
