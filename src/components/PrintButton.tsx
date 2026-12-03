"use client";

export function PrintButton({ compact = false }: { compact?: boolean }) {
  const cls = compact
    ? "text-xs text-slate-500 hover:text-slate-900 underline-offset-2 hover:underline print:hidden"
    : "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100 print:hidden";
  return (
    <button type="button" onClick={() => window.print()} className={cls}>
      {compact ? "PDF" : "Download PDF"}
    </button>
  );
}
