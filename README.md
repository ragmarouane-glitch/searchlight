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
to switch providers to live data, one source at a time:

| Key | Turns on |
| --- | --- |
| `DATAFORSEO_LOGIN` / `DATAFORSEO_PASSWORD` | Google rankings and Google AI Overviews |
| `OPENAI_API_KEY` | ChatGPT answers (Responses API with web search) |
| `GEMINI_API_KEY` | Gemini answers (Google Search grounding) |
| `PERPLEXITY_API_KEY` | Perplexity answers (Agent API with web search) |
| `CRON_SECRET` | Protects `/api/cron/daily` (daily rank snapshots) |
| `COLLECT_TOKEN` | Protects `/api/collect` (AI bot logger) |

Live AI answers are cached for `AI_CACHE_DAYS` (default 7) and shared across clients that track
the same prompt, so a page view never triggers a new paid call within that window.

## Layout

| Path | What |
| --- | --- |
| `src/lib/domain/` | Pure logic: answer analysis, multi-run aggregation, source gaps, bot classification, scoring, weekly actions (unit-tested) |
| `src/lib/providers/` | Data sources behind interfaces: `mock/` and `dataforseo.ts` |
| `src/lib/data/` | `Repository` interface, in-memory implementation, form validation |
| `supabase/migrations/` | Postgres schema with row-level security, for the Supabase repository |
| `src/lib/report.ts`, `src/lib/audit.ts` | Build a client report and the free audit |
| `src/app/(site)/` | Landing page + free audit, `/pricing`, `/dashboard` (clients, add/edit, agency settings) |
| `src/app/(report)/r/[token]` | White-label client report (secret link, print to PDF) |
| `src/app/api/` | `audit` (rate-limited), `collect` (bot logger), `cron/daily` |
| `workers/ai-bot-logger.js` | Cloudflare Worker that reports AI crawler and AI-referred visits |

## Next steps

1. Supabase: auth, a `SupabaseRepository`, workspace sign-up.
2. Background job queue for AI checks (instead of running them on first page view).
3. Stripe billing, Resend emails (weekly action list, audit results), alerts.
