import Link from "next/link";
import { PLANS } from "@/lib/plans";

export const metadata = { title: "Pricing · Searchlight" };

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-14">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-4xl font-semibold tracking-tight">Simple pricing, no per-seat fees</h1>
        <p className="mt-3 text-slate-600">Every plan includes Google rank tracking, AI visibility across ChatGPT, Gemini, Perplexity and AI Overviews, AI crawler analytics and the weekly action list.</p>
      </div>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {PLANS.map((p) => {
          const featured = p.id === "agency";
          return (
            <div key={p.id} className={`rounded-2xl border bg-white p-6 flex flex-col ${featured ? "border-indigo-500 ring-2 ring-indigo-500" : "border-slate-200"}`}>
              {featured && <div className="text-xs font-semibold text-indigo-600 mb-2">MOST POPULAR</div>}
              <h2 className="text-xl font-semibold">{p.name}</h2>
              <p className="text-sm text-slate-600 mt-1">{p.blurb}</p>
              <div className="mt-5"><span className="text-4xl font-semibold">${p.priceUsd}</span><span className="text-slate-500">/month</span></div>
              <ul className="mt-5 space-y-2 text-sm flex-1">
                <li>{p.clientSites} client sites</li>
                <li>{p.trackedKeywords.toLocaleString("en-US")} keywords tracked daily</li>
                <li>{p.aiPrompts} AI prompts tracked weekly on 4 engines</li>
                <li>Unlimited team members</li>
                <li>{p.whiteLabel ? "White-label client reports" : "Shareable client reports"}</li>
              </ul>
              <Link href="/dashboard" className={`mt-6 rounded-lg px-4 py-2.5 text-center font-medium ${featured ? "bg-indigo-600 text-white hover:bg-indigo-700" : "border border-slate-300 hover:bg-slate-100"}`}>
                Start free trial
              </Link>
            </div>
          );
        })}
      </div>
      <p className="mt-8 text-center text-sm text-slate-500">Founding offer: 50% off for the first 10 agencies, locked for 12 months.</p>
    </div>
  );
}
