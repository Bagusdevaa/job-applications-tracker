# Phase 4a — Gmail Ingestion Design

**Date:** 2026-06-05
**Status:** Approved
**Branch:** `feat/gmail-ingestion` (stacked on `feat/auth-google-oauth`)
**Scope:** A scheduled job that, per user, refreshes a Gmail access token from the
stored encrypted refresh token, fetches recent application-related emails,
pre-filters them, and stores their **metadata** in the `emails` table with
`parsed = false`. LLM parsing and writing `applications` is Phase 4b.

## Context

- Phase 3 stores an encrypted Google refresh token in `users.google_token`.
- Helpers available: `decryptToken` (`src/lib/crypto/token-cipher.ts`),
  `createAdminClient` (`src/lib/supabase/admin.ts`), `serverEnv`
  (`GOOGLE_CLIENT_ID/SECRET`, `CRON_SECRET`, `TOKEN_ENCRYPTION_KEY`).
- Schema `emails`: `gmail_message_id` is UNIQUE; columns `from_address`,
  `subject`, `received_at`, `parsed` (default false), `application_id`
  (nullable). **No body column** (by design).
- Phase 4 is split at the `emails.parsed` seam: 4a ingests (this spec), 4b
  parses.

## Decisions (locked during brainstorming)

| Aspect | Decision |
|---|---|
| Scope | Ingestion only — fill `emails` with `parsed=false`; do not touch `applications` |
| What we store | Metadata only (`gmail_message_id`, `from_address`, `subject`, `received_at`). No body persisted (privacy); 4b re-fetches the body |
| New-email detection | Gmail search `after:<epoch>` from `last_synced_at` (History API not used — YAGNI) |
| First-sync lookback | 90 days |
| OAuth mode | Stay in Testing; refresh token expires ~7 days. Pipeline must handle `invalid_grant` gracefully |
| `invalid_grant` handling | Null out `users.google_token` (the "needs reconnect" signal) + log; skip the user; never crash the cron |
| Cron auth | Verify `Authorization: Bearer <CRON_SECRET>` (Vercel Cron sends this when `CRON_SECRET` env is set) |
| Schedule | Daily (Vercel Hobby allows once/day); easy to increase on Pro |
| Testing | Vitest. TDD the pure units (pre-filter, query builder); mock `fetch` for the network units |

## Architecture / data flow

```
Vercel Cron → GET /api/cron  (verify CRON_SECRET)
  → load all users with a non-null google_token (service-role)
  → for each user: ingestUserEmails(user)   [isolated try/catch]
      getAccessToken(google_token)
        decrypt refresh token → POST Google token endpoint
        invalid_grant → throw InvalidGrantError
      build query: buildGmailQuery({ afterEpoch })   (afterEpoch from last_synced_at, else now-90d)
      listMessageIds(accessToken, query)             (paginated, capped)
      for each id: getMessageMetadata → isApplicationEmail() double-check
      upsert into emails (onConflict gmail_message_id, ignore; parsed=false)
      update users.last_synced_at = syncStartedAt
    on InvalidGrantError → set users.google_token = null; continue
  → return summary [{ userId, fetched, stored, skipped, error? }]
```

## Modules (one responsibility each)

| File | Responsibility | Test |
|---|---|---|
| `src/lib/gmail/signals.ts` | `ATS_DOMAINS`, `APPLICATION_KEYWORDS` constants (shared by pre-filter + query) | — |
| `src/lib/gmail/pre-filter.ts` | pure `isApplicationEmail({ from, subject }): boolean` | TDD |
| `src/lib/gmail/query.ts` | pure `buildGmailQuery({ afterEpoch }): string` | TDD |
| `src/lib/gmail/auth.ts` | `getAccessToken(encryptedRefreshToken): Promise<string>`; `InvalidGrantError` | mock fetch |
| `src/lib/gmail/client.ts` | `listMessageIds(accessToken, query, cap)`, `getMessageMetadata(accessToken, id)` | mock fetch |
| `src/lib/sync/ingest.ts` | `ingestUserEmails(user)` orchestration; returns a summary | integration |
| `src/app/api/cron/route.ts` | verify CRON_SECRET, iterate users, isolate per-user errors | integration |
| `vercel.json` | cron schedule | — |

## Details

- **Two-layer pre-filter:** the Gmail `q` narrows server-side (irrelevant mail is
  never downloaded); `isApplicationEmail()` re-checks each fetched message.
  Signals: ATS sender domains (greenhouse, lever, workday, workable, ashbyhq,
  myworkday, …) and subject/sender keywords (application, applied, interview,
  assessment, recruiter, …). The exact lists live in `signals.ts`.
- **Metadata extraction:** Gmail `messages.get?format=metadata` with
  `metadataHeaders=From,Subject`. `received_at` from `internalDate` (epoch ms).
- **Idempotent:** `gmail_message_id` UNIQUE + upsert `onConflict: do nothing`, so
  repeated runs never duplicate rows.
- **`last_synced_at`:** set to the timestamp captured at the **start** of the
  fetch, to avoid missing mail that arrives mid-sync. NULL → `afterEpoch =
  now − 90 days`.
- **Safety cap:** at most N messages per user per run (default 200); log when
  truncated so a huge first sync can't blow up.
- **`invalid_grant`:** `getAccessToken` throws `InvalidGrantError`;
  `ingestUserEmails` (or the cron) nulls `google_token`, logs, and continues.

## Error handling

- Per-user `try/catch` in the cron — one user's failure never breaks others.
- `InvalidGrantError` → null the token (reconnect signal), skip user.
- Other Gmail/network errors → log, skip the user, include in the summary.
- CRON_SECRET mismatch → `401`, do nothing.

## Testing & verification (Definition of Done)

- **Vitest TDD:** `isApplicationEmail` (accepts ATS/keyword mail, rejects
  unrelated) and `buildGmailQuery` (correct `q` string incl. `after:`).
- **Mocked `fetch`:** `getAccessToken` (success returns token; `invalid_grant`
  throws `InvalidGrantError`); `client` (parses metadata, follows pagination).
- `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm test` all green.
- **Manual E2E (user, real token):** hit `/api/cron` with the bearer secret →
  `emails` rows appear with `parsed=false`; a second run adds no duplicates;
  `users.last_synced_at` updates.

## Out of scope (Phase 4b)

- LLM parsing, re-fetching the email body, writing `applications` /
  `application_events`, application-level dedup (matcher), flipping
  `emails.parsed = true`.
