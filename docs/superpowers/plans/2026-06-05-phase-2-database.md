# Phase 2 — Database Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. This plan has a human-in-the-loop handoff (credentialed Supabase commands) and is executed inline by the controller, not via parallel subagents. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Apply the existing `0001_initial_schema.sql` migration to the hosted Supabase project `vpianmptoycbapgsldti`, then regenerate `src/lib/database.types.ts` from the real schema and verify consistency.

**Architecture:** The assistant runs all non-credentialed setup (`supabase init`, npm scripts, `.gitignore`). The user runs the credentialed/interactive commands (`login`, `link`, `db push`). After a confirmed push, the assistant regenerates types from the linked remote and verifies with the CLI + `tsc` + `build`.

**Tech Stack:** Supabase CLI 2.98.2 (via npx), Next.js 16 / TypeScript.

**Testing note:** No unit tests this phase. Verification is `supabase migration list --linked` + `npx tsc --noEmit` + `npm run build`.

**Commit style:** simple conventional commits, NO `Co-Authored-By` trailer.

---

## File Structure

| File | Responsibility | Owner |
|---|---|---|
| `supabase/config.toml` | Supabase CLI project config (project ref + defaults) | created by `supabase init` |
| `.gitignore` | ignore Supabase local link state | modified |
| `package.json` | add `db:push` / `db:types` / `db:migrations` scripts | modified |
| `src/lib/database.types.ts` | regenerated from the real remote schema | overwritten |

---

## Task 1: Local Supabase config + scripts (assistant, no credentials)

**Files:**
- Create: `supabase/config.toml`
- Modify: `.gitignore`, `package.json`

- [ ] **Step 1: Initialize Supabase config**

```bash
cd "/Users/bagusdeva/Documents/Personal Projects/job-tracker"
printf 'N\nN\n' | npx supabase init
```
Expected: `supabase/config.toml` created. The `printf 'N\nN\n'` answers "no" to the optional VS Code / Deno settings prompts. The existing `supabase/migrations/0001_initial_schema.sql` is untouched.

- [ ] **Step 2: Set the project_id in config.toml**

Confirm/set the `project_id` line near the top of `supabase/config.toml` to:
```toml
project_id = "vpianmptoycbapgsldti"
```
(`supabase init` may default it to the folder name; change it to the real ref.)

- [ ] **Step 3: Ensure local link state is gitignored**

Append to `.gitignore` if not already present (dedupe afterward):
```
# Supabase local state
supabase/.temp/
supabase/.branches/
```

- [ ] **Step 4: Add npm scripts**

In `package.json` `"scripts"`, add:
```json
"db:push": "supabase db push",
"db:types": "supabase gen types typescript --linked > src/lib/database.types.ts",
"db:migrations": "supabase migration list --linked"
```

- [ ] **Step 5: Verify nothing broke**

```bash
npx tsc --noEmit && npm run lint
```
Expected: both clean (no source changed yet, sanity check only).

- [ ] **Step 6: Commit**

```bash
git add supabase/config.toml .gitignore package.json
git commit -m "chore: supabase init and db npm scripts"
```

---

## Task 2: Credentialed commands (USER runs — handoff)

**Files:** none (remote state only)

The assistant pauses here and gives the user these exact commands. The user runs them in their terminal (interactive: browser login, DB password, push confirmation).

- [ ] **Step 1: Log in to Supabase**

```bash
npx supabase login
```
Expected: browser opens, token stored locally.

- [ ] **Step 2: Link the repo to the cloud project**

```bash
npx supabase link --project-ref vpianmptoycbapgsldti
```
Expected: prompts for the database password; on success, prints "Finished supabase link."

- [ ] **Step 3: Push the migration to the cloud**

```bash
npm run db:push
```
Expected: lists `0001_initial_schema.sql` as pending, asks to confirm — type `Y`. Finishes with the migration applied.

- [ ] **Step 4: Tell the assistant the result**

Report back: push succeeded, OR paste the error output if it failed (e.g. duplicate-object errors if the cloud project already had tables).

---

## Task 3: Regenerate types + verify (assistant, after push)

**Files:**
- Overwrite: `src/lib/database.types.ts`

- [ ] **Step 1: Confirm the migration is applied on the remote**

```bash
cd "/Users/bagusdeva/Documents/Personal Projects/job-tracker"
npm run db:migrations
```
Expected: a table listing version `0001` present in both Local and Remote columns.

- [ ] **Step 2: Regenerate types from the real schema**

```bash
npm run db:types
```
Expected: `src/lib/database.types.ts` overwritten with CLI-generated content containing the four tables (`users`, `applications`, `application_events`, `emails`).

- [ ] **Step 3: Verify the codebase still compiles against the regenerated types**

```bash
npx tsc --noEmit && npm run lint && npm run build
```
Expected: all green. The three Supabase clients import `Database` generically, so the regenerated shape stays compatible. If a client type error appears, inspect the generated file's `Database` export shape and adjust the client import path only — do NOT hand-edit the generated types.

- [ ] **Step 4: Commit**

```bash
git add src/lib/database.types.ts
git commit -m "feat: regenerate database types from remote schema"
```

---

## Self-Review

**Spec coverage:**
- §1 `supabase init` → Task 1 ✓
- §2 npm scripts → Task 1 Step 4 ✓
- §3 user-run login/link/push → Task 2 ✓
- §4 regenerate types + verify → Task 3 ✓
- §5 error handling (duplicate tables) → Task 2 Step 4 captures it for resolution ✓
- §6 out of scope (OAuth, seed) → not in any task ✓
- Definition of done (migration list applied + types regenerated + tsc/build green) → Task 3 Steps 1–3 ✓

**Placeholder scan:** none — every step has concrete commands.

**Consistency:** project ref `vpianmptoycbapgsldti` and the three script names (`db:push`, `db:types`, `db:migrations`) are used identically across Tasks 1–3.
