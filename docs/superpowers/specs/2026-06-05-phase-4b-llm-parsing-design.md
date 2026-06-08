# Phase 4b — LLM Parsing Design

**Date:** 2026-06-05
**Status:** Approved
**Branch:** `feat/llm-parsing` (stacked on `feat/gmail-ingestion`)
**Scope:** Turn `emails` rows with `parsed=false` into structured application
data: re-fetch the body, parse it with the LLM (Groq), match to an existing
application or create a new one, write `applications`/`application_events`, and
set `parsed=true`. The raw body is never persisted. Dashboard UI is Phase 5.

## Context

- Phase 4a fills `emails` with metadata (`parsed=false`). Helpers exist:
  `getAccessToken`/`InvalidGrantError` (`src/lib/gmail/auth.ts`),
  `listMessageIds`/`getMessageMetadata` (`src/lib/gmail/client.ts`),
  `createAdminClient`, `serverEnv` (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`),
  and the existing `/api/cron` (does ingestion per user).
- Schema: `applications` (`company_name` required, `role_title` nullable,
  `status` enum, `source`, `applied_at`, `updated_at` via trigger);
  `application_events` (`event_type` in {status_change, email_received, note},
  `status` free text, `occurred_at`); `emails.application_id` (nullable),
  `emails.parsed`.

## Decisions (locked during brainstorming)

| Aspect | Decision |
|---|---|
| LLM client | Raw `fetch` to `${LLM_BASE_URL}/chat/completions`, `response_format: json_object`, validate with Zod (no new dependency; provider swappable via env) |
| Application match key | `company_name` + `role_title`, normalized (lowercase, trim, collapse whitespace) |
| Status policy | Process unparsed emails ordered by `received_at` ASC; `applications.status` = the last (newest) email's status. Every email also appends an `application_event` |
| Orchestration | Extend `/api/cron`: per user, run `ingest` then `parse` |
| Rate limit | Cap ~15 emails parsed per run (Groq 30 RPM + 60s); the rest stay `parsed=false` and carry over |
| Body | Re-fetched per email, truncated (~4000 chars) for the prompt, never persisted |
| False positives | LLM returns `is_application=false` for non-application mail; that email is marked `parsed=true` but creates no application |

## Data flow (per user, after ingest)

```
parseUserEmails(user, cap)
  getAccessToken(user.google_token)        invalid_grant → null token, skip user
  select emails where user_id, parsed=false  order by received_at asc, limit cap
  load the user's applications (id, company_name, role_title) for matching
  for each email (isolated try/catch):
    getMessageBody(accessToken, gmail_message_id)   truncate; do NOT store
    parseEmail({ from, subject, body }) → { is_application, company, role, status }
    if !is_application || !company:
        mark emails.parsed = true; continue
    appId = findMatchingApplication({ company, role }, apps)
    if appId:
        insert application_event (status_change/email_received, status, occurred_at=received_at)
        update applications.status = status            (ASC order ⇒ newest wins)
    else:
        insert applications (company_name, role_title, status, source='email', applied_at=received_at)
        insert initial application_event
        push the new app into the in-memory `apps` list (so later emails match it)
    update emails.application_id = appId; mark parsed = true
  return summary { userId, parsed, applicationsCreated, eventsAdded, error? }
```

## Modules (one responsibility each)

| File | Responsibility | Test |
|---|---|---|
| `src/lib/gmail/client.ts` (add) | `getMessageBody(accessToken, id): Promise<string>` — `format=full`, extract `text/plain`, base64url-decode | mock fetch |
| `src/lib/llm/schema.ts` | Zod `parsedEmailSchema` + `ParsedEmail` type | TDD |
| `src/lib/llm/parse-email.ts` | `parseEmail(input): Promise<ParsedEmail>` — prompt + Groq call + Zod validate | mock fetch |
| `src/lib/sync/matcher.ts` | pure `normalizeKey` + `findMatchingApplication(parsed, apps)` | TDD |
| `src/lib/sync/parse.ts` | `parseUserEmails(user, cap)` orchestration | integration |
| `src/app/api/cron/route.ts` (modify) | per user: `ingest` then `parse` | integration |

## LLM contract

`parsedEmailSchema`:
```
is_application: boolean
company: string | null
role: string | null
status: 'applied'|'screening'|'interview'|'offer'|'rejected'|'ghosted'|'withdrawn' | null
```
System prompt instructs: classify whether the email is about the user's own job
application; if not, set `is_application=false`. Extract the hiring company (not
the ATS vendor), the role title, and the current application status. Output JSON
only. The model is called with `temperature: 0` and `response_format:
{ type: "json_object" }`.

## Status & matching details

- **Normalization** (`matcher.ts`): lowercase, trim, collapse internal
  whitespace, on both company and role; `role` null/empty normalizes to `""` so
  a missing role still matches consistently.
- **Match**: an email matches an application when normalized company AND role are
  equal. No match → create a new application.
- **ASC processing** makes "last write wins" equal to "newest email wins", so
  `applications.status` ends correct without per-event time comparisons.
- New applications get `source='email'`, `applied_at = email.received_at`.

## Error handling

- Per-email `try/catch`: one email's failure (body fetch, LLM, invalid JSON,
  Zod) leaves it `parsed=false` (retried next run) and is logged — the batch
  continues.
- LLM HTTP error or schema-invalid output → throw inside `parseEmail`; the
  orchestrator catches it per email.
- `invalid_grant` during parse → null `google_token`, skip the user (same as 4a).
- Body truncation bounds tokens/cost.

## Testing & verification (Definition of Done)

- **Vitest TDD:** `matcher` (same company+role matches; different role does not;
  case/whitespace-insensitive; null role handled) and `schema` (valid object
  passes; missing/invalid fields rejected).
- **Mocked `fetch`:** `getMessageBody` (extracts `text/plain` from a multipart
  payload), `parseEmail` (valid JSON → validated object; malformed JSON throws).
- `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm test` all green.
- **Manual E2E (user):** call `/api/cron` with the bearer secret →
  `applications` and `application_events` rows appear; the matched email's
  `emails.application_id` is set and `parsed=true`; a follow-up email for the
  same company+role adds an event rather than a new application; a second cron
  run does not double-process (`parsed=true` already).

## Out of scope (Phase 5)

- Dashboard UI rendering applications and their event timeline.
