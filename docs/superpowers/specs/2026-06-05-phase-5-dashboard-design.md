# Phase 5 — Dashboard UI Design

**Date:** 2026-06-05
**Status:** Approved
**Branch:** `feat/dashboard` (stacked on `feat/llm-parsing`)
**Scope:** The full dashboard where a user sees every job application and its
status: summary strip, applications list (table → stacked cards on mobile),
status badges, filters/search/sort, an application-detail drawer with an event
timeline, empty states, sync status with a manual "Sync now" action, and a
reconnect banner. Plus a session-authenticated `POST /api/sync`.

## Context

- Pipeline (Phase 4a/4b) fills `applications` / `application_events` / `emails`.
- `dashboard/page.tsx` is currently a placeholder (shows email + sign out).
- Only the shadcn `button` component is installed.
- RLS policies "applications all own" / "events all own" / "emails all own" +
  the `authenticated` grants from migration `0002` let the cookie-based server
  client read the signed-in user's own rows directly (no admin client needed
  for reads).
- Fonts **Geist** + **Geist Mono** are already wired in `layout.tsx` from the
  scaffold.

## Design language (from the design brief)

This is a **functional data dashboard — a calm productivity tool, not a landing
page.** Aesthetic: refined-utilitarian / editorial-calm (Linear × Things 3).

| Aspect | Decision |
|---|---|
| Theme | Light, warm off-white foundation, near-black text (dark mode deferred) |
| Accent | A single restrained "ink" (near-black blue-slate) for primary actions/focus/links — deliberately not green/blue/terracotta, so it never competes with the status colors |
| Typography | Geist for UI/body; **Geist Mono for data fields** (dates, counts, status codes) |
| Status colors | Muted, low-saturation, semantic, WCAG AA: applied=slate, screening=soft blue, interview=amber/ochre, offer=muted green, rejected=muted terracotta, ghosted=faded gray, withdrawn=faded gray |
| Motion | Subtle only: hover/state transitions + at most one staggered list reveal on load |
| Density | ~6/10 — efficient but breathable; predictable, scannable structure |
| Dial settings | DESIGN_VARIANCE ~4, MOTION_INTENSITY ~2, VISUAL_DENSITY ~6 |

During implementation the UI subagents use the project `design-taste-frontend`
skill, treating this as a dashboard (not a marketing site) per the dials above.

## Data access (reads via RLS)

The dashboard server component uses the cookie-based server client; RLS scopes
every read to the signed-in user. Initial load issues:
- `applications` (id, company_name, role_title, status, applied_at, updated_at)
- `application_events` (application_id, event_type, status, occurred_at) — all
  the user's, grouped client-side per application for the timeline
- `emails` with a non-null `application_id` (id, application_id, subject,
  received_at) — source-email subjects for the drawer
- `users` (last_synced_at, google_token) — for sync status + reconnect banner
  (`google_token` null ⇒ reconnect needed)

## Components & screens (the 6 brief components)

| Component | Responsibility |
|---|---|
| `ReconnectBanner` | Shown when `google_token` is null (token expired/revoked, ~7-day testing-mode cycle); calm prompt to reconnect Google — no alarm |
| `SyncStatus` | "last synced X ago" (mono) + a **Sync now** button → `POST /api/sync` |
| `SummaryStrip` | Counts per status as a quiet pipeline (not a flashy chart) |
| `Toolbar` | Filter by status + search company/role + sort by date — client-side over the already-loaded list; inline, lightweight |
| `ApplicationsTable` / `ApplicationRow` | Desktop table (company, role, status badge, applied date, last update; mono + right-aligned dates); collapses to stacked cards on mobile; row opens the drawer |
| `StatusBadge` | Maps a status to its muted color + label |
| `ApplicationDrawer` + `Timeline` | Drawer with a vertical timeline from `application_events` (the signature detail) + source email subjects; renders fine with a single "Applied" node |
| `EmptyState` | First-run ("No applications yet — connect Gmail and we'll find them") and filtered-empty ("Nothing matches these filters") |

**Real-data handling:** truncate long company/role names (full value on hover /
in the drawer), never break layout; `role_title` null → "Role not specified";
single-event timelines look intentional; dates/counts use mono + right-align.

## Backend — `POST /api/sync`

Triggered by the signed-in user (authenticated via `getUser()`, NOT the cron
secret). It runs `ingestUserEmails` + `parseUserEmails` for that one user (the
encrypted token is read server-side via the admin client, scoped to the
authenticated user's id), returns a summary. `export const dynamic =
"force-dynamic"`, `maxDuration = 60`. Reuses the Phase 4 pipeline. If the user
is not authenticated → `401`.

## File structure

```
src/lib/dashboard/status-meta.ts      # status -> { label, badge classes } (TDD)
src/lib/dashboard/filter.ts           # pure filter/search/sort over applications (TDD)
src/lib/format/relative-time.ts       # "X ago" formatter (TDD)
src/lib/dashboard/queries.ts          # server-side reads (apps / events / emails / user)
src/components/dashboard/
  summary-strip.tsx, toolbar.tsx, applications-table.tsx, application-row.tsx,
  status-badge.tsx, application-drawer.tsx, timeline.tsx, empty-state.tsx,
  reconnect-banner.tsx, sync-status.tsx
src/app/dashboard/page.tsx            # assembles the above (server component)
src/app/api/sync/route.ts             # manual sync (session-authenticated)
src/components/ui/                     # add shadcn: badge, card, table, sheet, input, select, skeleton
src/app/globals.css                   # theme tokens + status color variables
```

## Error handling

- Reconnect banner is the graceful path for an expired token (no crash).
- `/api/sync` failures return a JSON error; the client shows a quiet inline
  message, not a blocking error.
- Long/missing fields handled per "real-data handling" above.

## Testing & verification (Definition of Done)

- **Vitest TDD (pure logic):** `status-meta` (every status maps to a label +
  classes), `filter` (status filter, company/role search, date sort), and
  `relative-time` ("just now", minutes/hours/days ago).
- Components and `/api/sync` are verified by `npm run build` + manual E2E (React
  Testing Library is still deferred).
- `npx tsc --noEmit`, `npm run lint`, `npm run build`, `npm test` all green.
- **Manual E2E (user):** the dashboard lists the user's applications with status
  badges and dates; the summary strip shows correct per-status counts; a row
  opens the drawer with its event timeline; filters/search/sort work; "Sync now"
  triggers a sync and refreshes; the reconnect banner appears when the token is
  null; empty states render for no-data and filtered-empty; layout works on a
  phone.

## Out of scope

- Dark mode (deferred).
- "Unconfirmed status" treatment (needs a parser-confidence field not in the
  schema).
- Parse-accuracy improvements (deliberately deferred to post-MVP).
