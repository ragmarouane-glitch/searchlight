import Link from "next/link";
import { AuditForm } from "@/components/AuditForm";

const FEATURES = [
  { title: "AI visibility tracking", body: "See how often ChatGPT, Gemini, Perplexity and Google AI Overviews recommend each client, and which competitors they name instead." },
  { title: "Daily Google rankings", body: "Track keywords by country, city and device, with alerts when a page drops." },
  { title: "Source gaps", body: "Find the review sites, forums and articles AI engines cite for competitors, so you know where your client needs to appear." },
  { title: "AI crawler analytics", body: "A tiny snippet shows when GPTBot, ClaudeBot and PerplexityBot read the site, and how many visitors AI engines send." },
  { title: "Weekly action list", body: "3 to 5 plain-English tasks per client, ranked by impact. No cockpit of charts to decode." },
  { title: "White-label reports", body: "Send each client a branded report and link, with no per-seat pricing." },
];

export default function Home() {
  return (
    <div>
      <section className="mx-auto max-w-4xl px-6 pt-16 pb-12 text-center">
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight">
          Is ChatGPT recommending your brand?
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          Searchlight tracks your Google rankings and your visibility in AI answers, then tells you exactly what to fix each week.
          Built for agencies and the businesses they serve.
        </p>
        <div className="mt-8">
          <AuditForm />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{f.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link href="/login" className="inline-block rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-medium hover:bg-slate-100">
            Try the demo: agency and client views →
          </Link>
        </div>
      </section>
    </div>
  );
}
