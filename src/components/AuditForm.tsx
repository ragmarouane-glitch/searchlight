"use client";

import { useState } from "react";
import type { AuditResult } from "@/lib/audit";
import { AI_ENGINES, ENGINE_LABELS } from "@/lib/domain/types";
import { Meter, ScoreRing } from "./ui";

export function AuditForm() {
  const [domain, setDomain] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ domain, category }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Something went wrong.");
      setResult(json as AuditResult);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-3">
        <label className="flex-1">
          <span className="sr-only">Your website</span>
          <input
            required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="yourcompany.com"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500"
          />
        </label>
        <label className="flex-1">
          <span className="sr-only">What you sell</span>
          <input
            required value={category} onChange={(e) => setCategory(e.target.value)} placeholder="What you sell, e.g. help desk software"
            className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-indigo-500"
          />
        </label>
        <button
          type="submit" disabled={loading}
          className="rounded-lg bg-indigo-600 px-6 py-3 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {loading ? "Checking…" : "Run free audit"}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}

      {result && (
        <div className="mt-8 grid gap-6 md:grid-cols-[auto_1fr] items-start rounded-xl border border-slate-200 bg-white p-6 text-left">
          <div className="flex flex-col items-center">
            <ScoreRing score={result.score} />
            <div className="text-sm text-slate-500 mt-1">AI visibility</div>
          </div>
          <div className="space-y-5">
            <div className="space-y-2">
              {AI_ENGINES.map((e) => (
                <div key={e} className="grid grid-cols-[140px_1fr] items-center gap-3 text-sm">
                  <span>{ENGINE_LABELS[e]}</span>
                  <Meter value={result.byEngine[e].mentionRate} label={`${ENGINE_LABELS[e]} mention rate`} />
                </div>
              ))}
            </div>
            {result.actions.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2">Your top fixes</h3>
                <ol className="list-decimal pl-5 space-y-2 text-sm">
                  {result.actions.map((a, i) => (
                    <li key={i}><span className="font-medium">{a.title}.</span> <span className="text-slate-600">{a.detail}</span></li>
                  ))}
                </ol>
              </div>
            )}
            <p className="text-xs text-slate-500">Prompts checked: {result.prompts.join(" · ")}</p>
          </div>
        </div>
      )}
    </div>
  );
}
