# Phase 2 — Database Design

**Date:** 2026-06-05
**Status:** Approved
**Branch:** `feat/database-setup`
**Scope:** Apply the existing `0001_initial_schema.sql` migration to the hosted
Supabase (cloud) project, then regenerate `src/lib/database.types.ts` from the
real schema and verify everything is consistent.

## Context

- `supabase/migrations/0001_initial_schema.sql` already exists (written in
  Phase 0). It is the single source of truth for the schema.
- No `supabase/config.toml` yet (project never ran `supabase init`), and the
  repo is not linked to any remote project.
- Supabase CLI 2.98.2 is available via `npx`. Docker is running (not needed for
  the cloud path, but available).
- Target cloud project ref: **`vpianmptoycbapgsldti`**
  (`https://vpianmptoycbapgsldti.supabase.co`). The ref is public, not a secret.
- `.env.local` already holds the project's Supabase credentials (never read or
  committed).

## Decisions (locked during brainstorming)

| Aspect | Decision |
|---|---|
| DB target | Hosted cloud project (link + `db push`), not local Docker stack |
| Credentialed steps | User runs `login` / `link` / `db push`; assistant prepares everything else |
| Type generation | Regenerate `database.types.ts` from the linked remote (overwrites the hand-written Phase 1 file) |
| Verification | `supabase migration list --linked` + `tsc` + `npm run build` (no runtime smoke script — YAGNI) |
| Seed data | None this phase |

## Division of labor

- **Assistant (no credentials):** `supabase init`, add npm scripts, ensure
  `.gitignore` covers Supabase local state. After the user pushes, regenerate
  types and run verification.
- **User (credentialed/interactive):** `supabase login`, `supabase link`,
  `supabase db push`. Exact commands provided below.

## 1. `supabase init`

Creates `supabase/config.toml` (contains `project_id` + public settings — safe
to commit; no secrets). Does NOT touch the existing migration. Ensure
`.gitignore` ignores `supabase/.temp/` and `supabase/.branches/` (local link
state). If `supabase init` prompts (e.g. "generate VS Code/Deno settings?"),
answer no to keep the repo clean.

## 2. npm scripts (`package.json`)

```json
"db:push": "supabase db push",
"db:types": "supabase gen types typescript --linked > src/lib/database.types.ts",
"db:migrations": "supabase migration list --linked"
```

## 3. Commands the USER runs (provided by assistant)

```bash
npx supabase login                                  # opens browser, stores access token
npx supabase link --project-ref vpianmptoycbapgsldti  # prompts for DB password
npm run db:push                                     # applies 0001 to cloud (confirm Y)
```

## 4. After a successful push — assistant runs

- `npm run db:types` → overwrites `src/lib/database.types.ts` with output
  generated from the real remote schema (the planned Phase 1 "B2 → regenerate
  later" step). The generated shape may differ slightly from the hand-written
  version (e.g. an internal version marker, `isOneToOne` relationship fields);
  this is expected. Consuming code uses `Database` generically, so the three
  Supabase clients remain compatible.
- Verify: `npm run db:migrations` shows `0001` applied on the remote;
  `npx tsc --noEmit` and `npm run build` are both green.

## 5. Error handling / notes

- If the cloud project already contains these tables (e.g. created by hand),
  `db push` will fail on duplicates. Assumption: the cloud project is fresh. If
  it is not, resolve at that point (`supabase migration repair` or manual drop)
  rather than guessing now.
- Migrations remain the only way to change the schema (per CLAUDE.md) — no
  dashboard edits.
- No secrets are committed; `config.toml` holds only the public project ref and
  default settings.

## 6. Out of scope (later phases)

- Google OAuth provider configuration in Supabase (Phase 3 — Auth).
- Seed data and any runtime DB smoke-test script.

## Definition of done

`supabase migration list --linked` shows `0001` applied on the remote,
`src/lib/database.types.ts` is regenerated from the real schema, and
`npx tsc --noEmit` + `npm run build` both pass.
