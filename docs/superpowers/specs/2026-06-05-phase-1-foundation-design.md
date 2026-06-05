# Phase 1 — Foundation Design

**Date:** 2026-06-05
**Status:** Approved
**Scope:** Scaffold the Next.js foundation for the Job Application Tracker, plus
Supabase client helpers, a validated env module, and hand-written DB types —
ready to be used by Phase 2 (database/auth).

## Decisions (locked during brainstorming)

| Aspect | Decision |
|---|---|
| Scope | Scaffold + Supabase client helpers + TS types from schema |
| Scaffold method | `create-next-app`, then adjust (A1) |
| DB types | Hand-written now from migration `0001`, regenerate later (B2) — no Docker |
| Styling/UI | Tailwind + shadcn/ui (init both; minimal components) |
| Testing | Deferred — not part of Phase 1 |
| Env validation | Single Zod module `src/lib/env.ts`, server-only vs `NEXT_PUBLIC` split |
| Package manager | npm (per CLAUDE.md commands) |

## Out of scope (later phases)

- Supabase local stack / Docker / running migrations
- Google OAuth flow and the `users` row bootstrap (Phase 3)
- Gmail fetch, pre-filter, LLM parser, cron sync (Phase 4)
- Dashboard UI beyond a placeholder landing page (Phase 5)
- Test framework (added when first testable `src/lib` logic lands)

## 1. Scaffold strategy

`create-next-app` refuses to run in a directory that already contains
non-standard files. This repo already has `CLAUDE.md`, `supabase/`,
`.env.example`, and `.claude/`. Strategy:

1. Run `create-next-app` in a **temporary subdirectory** with flags:
   `--typescript --app --tailwind --eslint --src-dir --import-alias "@/*" --use-npm`
2. Move the generated files into the project root, **without overwriting**
   `CLAUDE.md`, `supabase/`, `.env.example`, `.claude/`.
3. **Merge** the generated `.gitignore` into the existing one (ensure
   `.env.local`, `node_modules`, `.next` are ignored).
4. Remove the temporary subdirectory.

## 2. shadcn/ui init

`npx shadcn@latest init` (default style, Slate base color, CSS variables). This
produces `components.json`, the `cn()` helper in `src/lib/utils.ts`, and theme
setup in `globals.css`. Add a single example component (Button) to verify the
stack renders.

## 3. Final folder structure

```
src/
  app/
    layout.tsx          # metadata "Job Tracker"
    page.tsx            # landing placeholder (uses shadcn Button → proves stack)
    globals.css
    api/
      health/route.ts   # GET -> { ok: true }, proves API routing works
  lib/
    env.ts              # Zod validation of client (NEXT_PUBLIC_*) env
    env.server.ts       # Zod validation of server-only secrets ("server-only")
    env-format.ts       # shared, secret-free Zod error formatter
    database.types.ts   # hand-written Database type from migration 0001
    utils.ts            # cn() from shadcn
    supabase/
      client.ts         # browser client (anon key) — @supabase/ssr
      server.ts         # server client (cookie-based, respects RLS) — @supabase/ssr
      admin.ts          # service-role client, SERVER-ONLY, bypasses RLS (cron/parser)
  components/
    ui/                 # shadcn components land here
```

## 4. Env modules (Zod)

Zod validation split across two modules for hard bundle isolation (refined from
a single module during final review, to better guarantee the security goal):

- **`src/lib/env.ts`** exports **clientEnv** — `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY` (safe to import anywhere, browser or server).
- **`src/lib/env.server.ts`** exports **serverEnv** — everything else
  (`SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `GOOGLE_REDIRECT_URI`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`,
  `TOKEN_ENCRYPTION_KEY`, `CRON_SECRET`). The module starts with
  `import "server-only"`, so any client-side import is a build error and the
  server schema (and its values) can never reach the browser bundle.
- **`src/lib/env-format.ts`** holds a shared, secret-free error formatter used
  by both modules (DRY).
- On missing/invalid values, throw a single aggregated error naming exactly
  which variables are missing (fail-fast at import time).
- Extra validation: `TOKEN_ENCRYPTION_KEY` must decode to 32 bytes of base64
  (matches the encryption approach used later); URLs are validated with Zod v4
  `z.url()`.

## 5. Hand-written `database.types.ts`

A `Database` type whose shape is **identical** to `supabase gen types` output:
`Row`/`Insert`/`Update` per table, plus union types for the CHECK enums
(`applications.status`, `applications.source`, `application_events.event_type`).
Tables: `users`, `applications`, `application_events`, `emails`. Goal: once
Supabase is running, `supabase gen types` overwrites this file with zero changes
to consuming code. Supabase clients are generic over this `Database` type so
queries are fully typed.

## 6. Dependencies added

- Runtime: `@supabase/supabase-js`, `@supabase/ssr`, `zod`
  (plus scaffold: next/react/tailwind; plus shadcn: clsx/tailwind-merge/
  class-variance-authority/lucide-react)
- No test framework (per decision)

## 7. Error handling / failure modes

- `env.ts` throws an aggregated, human-readable error listing missing/invalid
  vars on first import.
- `admin.ts` depends on `serverEnv` and therefore fails fast if the service-role
  key is absent; it is never importable into client code.
- The scaffold conflict is avoided entirely by the temp-dir strategy (section 1).

## 8. Verification (no tests this phase)

- `npm run lint` is clean.
- `npm run build` succeeds (proves types + env module are sound).
- `npm run dev` boots, the home page renders, and `GET /api/health` returns
  `{ ok: true }`.
- Note: build/dev need `.env.local` populated enough to pass env validation.
  The assistant will NOT read or write `.env.local`; if a build fails on empty
  env, it will report which variables the user must fill in.

## 9. Execution / parallelism

- Scaffold steps (sections 1–2) are **sequential** and must complete first.
- After scaffolding, independent file creation can be **parallelized across
  agents**: env module, the three Supabase clients, database types, and
  layout/page/health route. This is sequenced in the implementation plan.
