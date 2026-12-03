# Searchlight (working name)

Search & AI visibility platform for agencies: daily Google rankings, brand visibility in
ChatGPT / Gemini / Perplexity / Google AI Overviews, cited-source gaps, AI crawler analytics
and a weekly plain-English action list.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run lint && npm run typecheck && npm run build
```

No accounts are needed: without API keys every provider returns deterministic demo data,
and the app shows a "Demo mode" banner. Copy `.env.example` to `.env.local` and fill keys
to switch providers to live data (DataForSEO rank tracking is wired; AI engines are next).

## Layout

| Path | What |
| --- | --- |
| `src/lib/domain/` | Pure logic: answer analysis, multi-run aggregation, source gaps, bot classification, scoring, weekly actions (unit-tested) |
| `src/lib/providers/` | Data sources behind interfaces: `mock/` and `dataforseo.ts` |
| `src/lib/data/store.ts` | In-memory demo store; Supabase replaces it |
| `src/lib/report.ts`, `src/lib/audit.ts` | Build a client report and the free audit |
| `src/app/` | Landing page with free audit, `/dashboard`, `/api/audit`, `/api/collect` |
| `workers/ai-bot-logger.js` | Cloudflare Worker that reports AI crawler and AI-referred visits |

## Next steps

1. Supabase: auth, projects, history of ranks and AI checks.
2. Live AI engine runners and a scheduled job queue.
3. White-label reports, Stripe billing, Resend emails.
