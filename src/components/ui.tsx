import type { ReactNode } from "react";

export function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-5 ${className}`}>
      {title && <h2 className="text-sm font-semibold text-slate-700 mb-3">{title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
      {hint && <div className="text-xs text-slate-500 mt-0.5">{hint}</div>}
    </div>
  );
}

/** Horizontal bar for a 0..1 share. */
export function Meter({ value, label }: { value: number; label?: string }) {
  const width = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 rounded-full bg-slate-100" role="meter" aria-valuenow={Math.round(width)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-2 rounded-full bg-indigo-500" style={{ width: `${width}%` }} />
      </div>
      <span className="w-10 text-right text-sm tabular-nums text-slate-700">{pct(value)}</span>
    </div>
  );
}

export function ScoreRing({ score }: { score: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  const color = score >= 60 ? "stroke-emerald-500" : score >= 30 ? "stroke-amber-500" : "stroke-rose-500";
  return (
    <svg viewBox="0 0 80 80" className="w-24 h-24" role="img" aria-label={`Score ${score} out of 100`}>
      <circle cx="40" cy="40" r={r} className="stroke-slate-100" strokeWidth="8" fill="none" />
      <circle
        cx="40" cy="40" r={r} fill="none" strokeWidth="8" strokeLinecap="round"
        className={color} strokeDasharray={`${(score / 100) * c} ${c}`} transform="rotate(-90 40 40)"
      />
      <text x="40" y="46" textAnchor="middle" className="fill-slate-900 text-[18px] font-semibold">{score}</text>
    </svg>
  );
}

export function RankChange({ position, previous }: { position: number | null; previous: number | null }) {
  if (position === null || previous === null || position === previous) return <span className="text-slate-400">–</span>;
  const up = position < previous;
  return (
    <span className={up ? "text-emerald-600" : "text-rose-600"}>
      {up ? "▲" : "▼"} {Math.abs(previous - position)}
    </span>
  );
}
