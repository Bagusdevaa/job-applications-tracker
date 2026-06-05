# Job Application Tracker

## What this is
A web app that tracks job applications by connecting to the user's Gmail.
It reads application-related emails, parses them with an LLM, and shows a
dashboard of every application and its current status.

## Stack
- Next.js (App Router, TypeScript) — frontend + API routes
- Supabase — PostgreSQL + Google OAuth auth
- LLM via Groq (OpenAI-compatible API) — parses emails into structured JSON. Configured via LLM_API_KEY / LLM_BASE_URL / LLM_MODEL so the provider is swappable.
- Gmail API — read-only access to the user's inbox (scope: gmail.readonly)
- Deploy target: Vercel (scheduled sync via Vercel Cron)

## Architecture
Background pipeline, runs on a schedule:

  Cron -> Gmail API (fetch new emails) -> cheap pre-filter ->
  LLM parser (extract JSON) -> PostgreSQL -> Dashboard

Pre-filter BEFORE the LLM: only send an email to the LLM if the sender domain
or subject matches application signals (ATS domains such as greenhouse, lever,
workday, workable; keywords such as "application", "applied", "interview").
This keeps LLM cost and latency low — never send the whole inbox to the model.

## Database (source of truth: supabase/migrations)
- users: account + ENCRYPTED Google refresh token + last_synced_at
- applications: one row per job application (company, role, status, applied_at)
- application_events: status-change history timeline per application
- emails: every relevant email; gmail_message_id is UNIQUE for de-duplication

## Conventions
- TypeScript everywhere; avoid `any`.
- Server-side logic in src/lib; route handlers in src/app/api.
- Anything touching the service-role key runs server-side only — never expose
  the service-role key to the browser.
- All schema changes go through migrations in supabase/migrations.
  Do NOT edit the schema by hand in the Supabase dashboard.

## Commands
- Dev server:        npm run dev
- Local Supabase:    npx supabase start  /  npx supabase stop
- New migration:     npx supabase migration new <name>
- Apply locally:     npx supabase db reset
- Push to remote:    npx supabase db push   (this prompts for confirmation)

## Security (important)
- Never commit secrets. All secrets live in .env.local (gitignored).
- The Google refresh token MUST be encrypted before being stored in `users`.
- The /api/cron sync endpoint MUST verify a CRON_SECRET header before running.
- Request only the minimal Gmail scope: gmail.readonly.

## What NOT to do
- Do not read or print the contents of .env / .env.local.
- Do not run destructive git commands (force push, hard reset) without asking.
- Do not push database migrations to the remote without confirmation.
