# Phase 5 — Dashboard UI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the full dashboard — summary strip, applications list (table → stacked cards), status badges, filters/search/sort, a detail drawer with an event timeline, empty states, sync status + manual "Sync now", and a reconnect banner — in a calm, refined-utilitarian light theme.

**Architecture:** Pure logic (status metadata, relative-time, filter/sort) is TDD'd. A server-side `queries` module reads the user's data via the RLS server client. The dashboard server page fetches data and hands it to client islands for interactivity (filters, drawer). A session-authenticated `/api/sync` reuses the Phase 4 pipeline.

**Tech Stack:** Next.js 16 App Router, Tailwind, shadcn/ui, Geist + Geist Mono, Supabase RLS server client, Vitest.

**Testing:** Vitest infra exists. TDD the pure helpers (`status-meta`, `relative-time`, `filter`). Components + `/api/sync` verified by `npm run build` + manual E2E (RTL deferred).

**Design execution:** For every UI component task (T5, T6, T8), the implementer MUST use the project `superpowers`-adjacent skill **`design-taste-frontend`**, treating this as a calm data dashboard (NOT a landing page) with dials DESIGN_VARIANCE ~4 / MOTION_INTENSITY ~2 / VISUAL_DENSITY ~6, honoring the design brief: warm off-white light theme, single restrained "ink" accent, Geist UI + Geist Mono for data fields, muted-semantic WCAG-AA status colors, subtle motion, responsive (stacked cards on mobile), full keyboard nav + visible focus + semantic HTML. The plan defines each component's contract; the skill realizes the styling.

**Commit style:** simple conventional commits, NO `Co-Authored-By` trailer.

**Parallelism:** T1–T3 (pure) and T7 (api) are independent. T4 precedes T5/T6/T8. T8 depends on T5/T6. Executed sequentially here.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/app/globals.css` (modify) | theme tokens + status color variables |
| `src/lib/dashboard/status-meta.ts` (+ test) | status → { label, badgeClass }, STATUS_ORDER |
| `src/lib/format/relative-time.ts` (+ test) | "X ago" formatter |
| `src/lib/dashboard/filter.ts` (+ test) | pure filter/search/sort over applications |
| `src/lib/dashboard/queries.ts` | server reads (apps / events / emails / user) |
| `src/app/api/sync/route.ts` | session-authenticated manual sync |
| `src/components/dashboard/*` | UI components (see T5/T6) |
| `src/app/dashboard/page.tsx` (rewrite) | assemble dashboard |
| `src/components/ui/*` | add shadcn: badge, card, table, sheet, input, select, skeleton |

---

## Task 1: Theme tokens + status metadata (TDD)

**Files:**
- Modify: `src/app/globals.css`
- Create: `src/lib/dashboard/status-meta.ts`, `src/lib/dashboard/status-meta.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/dashboard/status-meta.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES } from "@/lib/llm/schema";
import { getStatusMeta, STATUS_ORDER } from "./status-meta";

describe("getStatusMeta", () => {
  it("maps every known status to a non-empty label and badge class", () => {
    for (const status of APPLICATION_STATUSES) {
      const meta = getStatusMeta(status);
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.badgeClass.length).toBeGreaterThan(0);
    }
  });

  it("falls back to the raw value for an unknown status", () => {
    const meta = getStatusMeta("mystery");
    expect(meta.label).toBe("mystery");
    expect(meta.badgeClass.length).toBeGreaterThan(0);
  });

  it("exposes all statuses in display order", () => {
    expect(STATUS_ORDER).toEqual(APPLICATION_STATUSES);
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `npm test`
Expected: FAIL — cannot resolve `./status-meta`.

- [ ] **Step 3: Create `src/lib/dashboard/status-meta.ts`** (muted-semantic light-theme classes; the design-taste skill may refine the exact shades while keeping every status mapped and WCAG AA)

```ts
import { APPLICATION_STATUSES } from "@/lib/llm/schema";

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface StatusMeta {
  label: string;
  badgeClass: string;
}

const FALLBACK_CLASS = "bg-gray-50 text-gray-600 border-gray-200";

const STATUS_META: Record<ApplicationStatus, StatusMeta> = {
  applied: { label: "Applied", badgeClass: "bg-slate-100 text-slate-700 border-slate-200" },
  screening: { label: "Screening", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
  interview: { label: "Interview", badgeClass: "bg-amber-50 text-amber-800 border-amber-200" },
  offer: { label: "Offer", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "Rejected", badgeClass: "bg-orange-50 text-orange-800 border-orange-200" },
  ghosted: { label: "Ghosted", badgeClass: "bg-gray-50 text-gray-500 border-gray-200" },
  withdrawn: { label: "Withdrawn", badgeClass: "bg-gray-50 text-gray-400 border-gray-200" },
};

export const STATUS_ORDER = APPLICATION_STATUSES;

export function getStatusMeta(status: string): StatusMeta {
  return STATUS_META[status as ApplicationStatus] ?? { label: status, badgeClass: FALLBACK_CLASS };
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Set the light theme tokens in `src/app/globals.css`** using the design-taste-frontend skill: a warm off-white background, near-black foreground, a single restrained "ink" accent, and ensure Geist Mono is available as a utility (e.g. a `.font-mono` mapped to `--font-geist-mono`). Keep existing shadcn token structure; adjust values only. Verify the app still builds.

Run: `npm run build`
Expected: build succeeds.

- [ ] **Step 6: Commit**

```bash
git add src/lib/dashboard/status-meta.ts src/lib/dashboard/status-meta.test.ts src/app/globals.css
git commit -m "feat: add status metadata and light theme tokens"
```

---

## Task 2: Relative-time formatter (TDD)

**Files:**
- Create: `src/lib/format/relative-time.ts`, `src/lib/format/relative-time.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/format/relative-time.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { relativeTime } from "./relative-time";

const now = new Date("2026-06-08T12:00:00Z");

describe("relativeTime", () => {
  it("returns 'just now' for < 1 minute", () => {
    expect(relativeTime("2026-06-08T11:59:30Z", now)).toBe("just now");
  });
  it("formats minutes", () => {
    expect(relativeTime("2026-06-08T11:45:00Z", now)).toBe("15 minutes ago");
  });
  it("formats hours", () => {
    expect(relativeTime("2026-06-08T09:00:00Z", now)).toBe("3 hours ago");
  });
  it("formats days", () => {
    expect(relativeTime("2026-06-06T12:00:00Z", now)).toBe("2 days ago");
  });
  it("returns 'never' for null", () => {
    expect(relativeTime(null, now)).toBe("never");
  });
  it("uses singular units for 1", () => {
    expect(relativeTime("2026-06-08T11:00:00Z", now)).toBe("1 hour ago");
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `npm test`
Expected: FAIL — cannot resolve `./relative-time`.

- [ ] **Step 3: Create `src/lib/format/relative-time.ts`**

```ts
// `now` is injectable so the formatter stays pure and testable.
export function relativeTime(iso: string | null, now: Date = new Date()): string {
  if (!iso) return "never";
  const diffMs = now.getTime() - new Date(iso).getTime();
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return "just now";

  const units: [string, number][] = [
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, secs] of units) {
    const value = Math.floor(seconds / secs);
    if (value >= 1) {
      return `${value} ${unit}${value === 1 ? "" : "s"} ago`;
    }
  }
  return "just now";
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/format/relative-time.ts src/lib/format/relative-time.test.ts
git commit -m "feat: add relative-time formatter"
```

---

## Task 3: Applications filter/search/sort (TDD)

**Files:**
- Create: `src/lib/dashboard/filter.ts`, `src/lib/dashboard/filter.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/dashboard/filter.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { filterApplications, type DashboardApplication } from "./filter";

const apps: DashboardApplication[] = [
  { id: "1", company_name: "Acme", role_title: "Engineer", status: "applied", applied_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-02T00:00:00Z" },
  { id: "2", company_name: "Globex", role_title: null, status: "interview", applied_at: "2026-03-01T00:00:00Z", updated_at: "2026-03-02T00:00:00Z" },
  { id: "3", company_name: "Initech", role_title: "Designer", status: "applied", applied_at: null, updated_at: "2026-02-01T00:00:00Z" },
];

describe("filterApplications", () => {
  it("filters by status", () => {
    const out = filterApplications(apps, { status: "applied", query: "", sort: "applied_desc" });
    expect(out.map((a) => a.id)).toEqual(["1", "3"]);
  });
  it("searches company and role case-insensitively", () => {
    expect(filterApplications(apps, { status: "all", query: "eng", sort: "applied_desc" }).map((a) => a.id)).toEqual(["1"]);
    expect(filterApplications(apps, { status: "all", query: "GLOBEX", sort: "applied_desc" }).map((a) => a.id)).toEqual(["2"]);
  });
  it("sorts by applied date descending with nulls last", () => {
    expect(filterApplications(apps, { status: "all", query: "", sort: "applied_desc" }).map((a) => a.id)).toEqual(["2", "1", "3"]);
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `npm test`
Expected: FAIL — cannot resolve `./filter`.

- [ ] **Step 3: Create `src/lib/dashboard/filter.ts`**

```ts
import type { ApplicationStatus } from "@/lib/dashboard/status-meta";

export interface DashboardApplication {
  id: string;
  company_name: string;
  role_title: string | null;
  status: ApplicationStatus | string;
  applied_at: string | null;
  updated_at: string;
}

export interface FilterOptions {
  status: ApplicationStatus | "all" | string;
  query: string;
  sort: "applied_desc" | "applied_asc" | "updated_desc";
}

export function filterApplications(
  apps: DashboardApplication[],
  opts: FilterOptions,
): DashboardApplication[] {
  const q = opts.query.trim().toLowerCase();
  const filtered = apps.filter((a) => {
    if (opts.status !== "all" && a.status !== opts.status) return false;
    if (!q) return true;
    return (
      a.company_name.toLowerCase().includes(q) ||
      (a.role_title ?? "").toLowerCase().includes(q)
    );
  });

  const time = (v: string | null) => (v ? new Date(v).getTime() : null);
  return filtered.sort((a, b) => {
    if (opts.sort === "updated_desc") {
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    }
    const av = time(a.applied_at);
    const bv = time(b.applied_at);
    if (av === null && bv === null) return 0;
    if (av === null) return 1; // nulls last
    if (bv === null) return -1;
    return opts.sort === "applied_asc" ? av - bv : bv - av;
  });
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/dashboard/filter.ts src/lib/dashboard/filter.test.ts
git commit -m "feat: add dashboard filter/search/sort"
```

---

## Task 4: shadcn components + dashboard queries

**Files:**
- Create: `src/components/ui/{badge,card,table,sheet,input,select,skeleton}.tsx` (via CLI), `src/lib/dashboard/queries.ts`

- [ ] **Step 1: Add the shadcn components**

```bash
cd "/Users/bagusdeva/Documents/Personal Projects/job-tracker"
npx shadcn@latest add badge card table sheet input select skeleton
```
Expected: the seven component files appear under `src/components/ui/`.

- [ ] **Step 2: Create `src/lib/dashboard/queries.ts`**

```ts
import "server-only";
import type { DashboardApplication } from "@/lib/dashboard/filter";
import { createClient } from "@/lib/supabase/server";

export interface DashboardEvent {
  application_id: string;
  event_type: string;
  status: string | null;
  occurred_at: string;
}

export interface DashboardSourceEmail {
  application_id: string | null;
  subject: string | null;
  received_at: string | null;
}

export interface DashboardData {
  applications: DashboardApplication[];
  events: DashboardEvent[];
  sourceEmails: DashboardSourceEmail[];
  lastSyncedAt: string | null;
  needsReconnect: boolean;
}

// Reads the signed-in user's data via the RLS server client. Returns null when
// there is no authenticated user (caller redirects to /login).
export async function getDashboardData(): Promise<DashboardData | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [appsRes, eventsRes, emailsRes, userRes] = await Promise.all([
    supabase
      .from("applications")
      .select("id, company_name, role_title, status, applied_at, updated_at"),
    supabase
      .from("application_events")
      .select("application_id, event_type, status, occurred_at")
      .order("occurred_at", { ascending: true }),
    supabase
      .from("emails")
      .select("application_id, subject, received_at")
      .not("application_id", "is", null),
    supabase.from("users").select("last_synced_at, google_token").eq("id", user.id).single(),
  ]);

  return {
    applications: (appsRes.data ?? []) as DashboardApplication[],
    events: (eventsRes.data ?? []) as DashboardEvent[],
    sourceEmails: (emailsRes.data ?? []) as DashboardSourceEmail[],
    lastSyncedAt: userRes.data?.last_synced_at ?? null,
    needsReconnect: !userRes.data?.google_token,
  };
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint`
Expected: clean. If a Supabase select type error appears, report BLOCKED with the message (do not edit `database.types.ts`).

- [ ] **Step 4: Commit**

```bash
git add src/components/ui src/lib/dashboard/queries.ts
git commit -m "feat: add shadcn primitives and dashboard queries"
```

---

## Task 5: Presentational components (use design-taste-frontend skill)

**Files:**
- Create: `src/components/dashboard/{status-badge,summary-strip,empty-state,reconnect-banner,sync-status}.tsx`

Implement each to the contract below, realizing styling with the `design-taste-frontend` skill (calm dashboard, dials 4/2/6, brief's status colors via `getStatusMeta`, Geist Mono for numbers/dates, WCAG AA, semantic HTML, visible focus).

- [ ] **Step 1: `status-badge.tsx`** — `StatusBadge({ status: string })`: renders the shadcn `Badge` with `getStatusMeta(status).label` and `.badgeClass`. Server-safe (no hooks).

- [ ] **Step 2: `summary-strip.tsx`** — `SummaryStrip({ applications })`: computes counts per status (in `STATUS_ORDER`) and renders a quiet horizontal pipeline of count + label per status (counts in Geist Mono). Zero-count statuses are dimmed, not hidden. Server-safe.

- [ ] **Step 3: `empty-state.tsx`** — `EmptyState({ variant: "no-data" | "filtered" })`: "no-data" → "No applications yet — connect Gmail and we'll find them"; "filtered" → "Nothing matches these filters". Intentional, centered, calm. Server-safe.

- [ ] **Step 4: `reconnect-banner.tsx`** — `ReconnectBanner()`: a calm (non-alarming) banner explaining the Google connection expired and a link/button to `/login` to reconnect. Server-safe.

- [ ] **Step 5: `sync-status.tsx`** — `SyncStatus({ lastSyncedAt })` (client component): shows "Last synced {relativeTime(lastSyncedAt)}" (mono) and a **Sync now** button that POSTs to `/api/sync`, disables while in-flight, and calls `router.refresh()` on success; shows a quiet inline error on failure.

- [ ] **Step 6: Verify + commit**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: all green.
```bash
git add src/components/dashboard
git commit -m "feat: add dashboard presentational components"
```

---

## Task 6: Applications table, drawer, and timeline (use design-taste-frontend skill)

**Files:**
- Create: `src/components/dashboard/{toolbar,applications-table,application-row,application-drawer,timeline}.tsx`

Implement to the contract below with the `design-taste-frontend` skill (responsive table → stacked cards on mobile; mono + right-aligned dates; truncate long names with full value in title/drawer; `role_title` null → "Role not specified"; keyboard-operable rows + drawer; subtle hover/reveal).

- [ ] **Step 1: `toolbar.tsx`** (client) — `Toolbar({ value, onChange })` controlling `FilterOptions` (status `select`, search `input`, sort `select`). Inline, lightweight.

- [ ] **Step 2: `timeline.tsx`** — `Timeline({ events, sourceEmails })`: a vertical timeline from `application_events` (ordered by `occurred_at`), each node showing the event status/type + date (mono); appends source email subjects. Must look intentional with a single node.

- [ ] **Step 3: `application-drawer.tsx`** (client) — `ApplicationDrawer({ application, events, sourceEmails, open, onOpenChange })`: shadcn `Sheet` showing the application header (company, role, status badge) + `Timeline` for that application.

- [ ] **Step 4: `application-row.tsx` + `applications-table.tsx`** (client) — the table renders rows (company, role, `StatusBadge`, applied date, last update); a row click/Enter opens the drawer for that application. On mobile it collapses to stacked cards. Receives the already-filtered list.

- [ ] **Step 5: Verify + commit**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: all green.
```bash
git add src/components/dashboard
git commit -m "feat: add applications table, drawer, and timeline"
```

---

## Task 7: Manual sync endpoint

**Files:**
- Create: `src/app/api/sync/route.ts`

- [ ] **Step 1: Create `src/app/api/sync/route.ts`**

```ts
import { NextResponse } from "next/server";
import { ingestUserEmails } from "@/lib/sync/ingest";
import { parseUserEmails } from "@/lib/sync/parse";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Read the encrypted token server-side, scoped to this authenticated user.
  const admin = createAdminClient();
  const { data: row } = await admin
    .from("users")
    .select("id, google_token, last_synced_at")
    .eq("id", user.id)
    .single();

  if (!row?.google_token) {
    return NextResponse.json({ error: "reconnect_required" }, { status: 409 });
  }

  const u = { id: row.id, google_token: row.google_token, last_synced_at: row.last_synced_at };
  const ingest = await ingestUserEmails(u);
  const parse = ingest.reauthRequired
    ? { userId: u.id, parsed: 0, applicationsCreated: 0, eventsAdded: 0, reauthRequired: true }
    : await parseUserEmails(u);

  return NextResponse.json({ ok: true, ingest, parse });
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: all green; `/api/sync` listed.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/sync/route.ts
git commit -m "feat: add session-authenticated manual sync endpoint"
```

---

## Task 8: Assemble the dashboard page (use design-taste-frontend skill)

**Files:**
- Create: `src/components/dashboard/dashboard-client.tsx`
- Rewrite: `src/app/dashboard/page.tsx`

- [ ] **Step 1: `dashboard-client.tsx`** (client) — `DashboardClient({ applications, events, sourceEmails })`: holds `FilterOptions` state + selected-application drawer state; runs `filterApplications`; renders `Toolbar`, `SummaryStrip` (over the FULL list, not filtered), `ApplicationsTable` (filtered), `EmptyState` ("no-data" when zero apps, "filtered" when filter yields none), and `ApplicationDrawer`. Group `events`/`sourceEmails` by `application_id` for the drawer.

- [ ] **Step 2: Rewrite `src/app/dashboard/page.tsx`** (server)

```tsx
import { redirect } from "next/navigation";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { ReconnectBanner } from "@/components/dashboard/reconnect-banner";
import { SyncStatus } from "@/components/dashboard/sync-status";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getDashboardData } from "@/lib/dashboard/queries";

export default async function DashboardPage() {
  const data = await getDashboardData();
  if (!data) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
        <div className="flex items-center gap-3">
          <SyncStatus lastSyncedAt={data.lastSyncedAt} />
          <SignOutButton />
        </div>
      </header>

      {data.needsReconnect ? <ReconnectBanner /> : null}

      <DashboardClient
        applications={data.applications}
        events={data.events}
        sourceEmails={data.sourceEmails}
      />
    </main>
  );
}
```
Use the design-taste-frontend skill to refine spacing/structure to the brief while keeping this composition.

- [ ] **Step 3: Verify + commit**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: all green; `/dashboard` builds.
```bash
git add src/components/dashboard/dashboard-client.tsx src/app/dashboard/page.tsx
git commit -m "feat: assemble dashboard page"
```

---

## Task 9: Full verification + manual E2E handoff

**Files:** none (verification only)

- [ ] **Step 1: Run all automated checks**

```bash
cd "/Users/bagusdeva/Documents/Personal Projects/job-tracker"
npm test && npx tsc --noEmit && npm run lint && npm run build
```
Expected: status-meta/relative-time/filter tests pass; tsc, lint, build all green; `/dashboard`, `/api/sync` listed.

- [ ] **Step 2: Confirm a clean tree**

Run: `git status --short`
Expected: empty.

- [ ] **Step 3: Hand off manual E2E**

With `npm run dev` and a signed-in user that has applications, verify: the dashboard lists applications with status badges + mono dates; the summary strip shows correct per-status counts; filters/search/sort work; a row opens the drawer with its event timeline (and a single-event app still looks right); "Sync now" runs and the page refreshes; the reconnect banner appears when `google_token` is null; empty states render for no-data and filtered-empty; the layout collapses cleanly on a narrow (mobile) viewport; keyboard navigation + visible focus work.

---

## Self-Review

**Spec coverage:**
- Theme tokens + typography (light off-white, ink accent, Geist/Geist Mono) → Task 1 + design skill across UI tasks ✓
- Status colors → Task 1 `status-meta` ✓
- RLS reads (apps/events/emails/user) → Task 4 `queries` ✓
- Reconnect banner → Task 5 ✓
- Sync status + manual sync → Task 5 `SyncStatus` + Task 7 `/api/sync` ✓
- Summary strip → Task 5 ✓
- Filter/search/sort → Task 3 (logic) + Task 6 `Toolbar` + Task 8 wiring ✓
- Applications list (table → stacked cards) → Task 6 ✓
- Status badge → Task 5 ✓
- Detail drawer + timeline → Task 6 ✓
- Empty states → Task 5 + Task 8 wiring ✓
- Real-data handling (truncate, null role, single-event timeline, mono dates) → Tasks 5/6 contracts ✓
- Testing (TDD pure helpers) + verification → Tasks 1–3, 9 ✓
- Out of scope (dark mode, unconfirmed status) → not in any task ✓

**Placeholder scan:** logic/data/API tasks contain complete code; UI tasks carry explicit per-component contracts realized by the design-taste-frontend skill (an intentional, stated boundary — not an undefined placeholder).

**Type/name consistency:** `DashboardApplication` (Task 3) reused by `queries` (Task 4) and components. `getStatusMeta`/`STATUS_ORDER` (Task 1) used by `StatusBadge`/`SummaryStrip` (Task 5). `relativeTime` (Task 2) used by `SyncStatus` (Task 5). `filterApplications`/`FilterOptions` (Task 3) used by `Toolbar` (Task 6) + `DashboardClient` (Task 8). `getDashboardData`/`DashboardData`/`DashboardEvent`/`DashboardSourceEmail` (Task 4) used by the page (Task 8). `ingestUserEmails`/`parseUserEmails` reused by `/api/sync` (Task 7). Columns match migration `0001`.
```
