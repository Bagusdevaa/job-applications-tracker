# Phase 4b — LLM Parsing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `parsed=false` emails into structured `applications`/`application_events` via the Groq LLM, matching follow-up emails to existing applications, then mark them `parsed=true`.

**Architecture:** Pure units (`matcher`, Zod `schema`) are TDD'd. Network units (`parse-email` LLM call, `getMessageBody`) wrap `fetch` and are tested with a mocked `fetch`. `parseUserEmails` orchestrates per user; `/api/cron` runs ingest then parse per user. Emails are processed oldest-first so the latest status wins.

**Tech Stack:** Groq (OpenAI-compatible) via raw `fetch`, Zod, Gmail REST, Supabase service-role client, Vitest.

**Testing:** Vitest infra (server-only stub + injected env) already exists from Phase 4a. TDD `matcher` + `schema`; mock `fetch` for `parse-email` + `getMessageBody`; `parse`/`cron` verified by tsc/build + manual E2E.

**Commit style:** simple conventional commits, NO `Co-Authored-By` trailer.

**Parallelism:** T1, T2, T4 are independent. T3 needs T2. T5 needs T1–T4. T6 needs T5. T7 last. Executed sequentially here for simplicity.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/sync/matcher.ts` (+ test) | pure normalize + `findMatchingApplication` |
| `src/lib/llm/schema.ts` (+ test) | Zod `parsedEmailSchema`, `ParsedEmail`, `APPLICATION_STATUSES` |
| `src/lib/llm/parse-email.ts` (+ test) | `parseEmail` — prompt + Groq call + Zod validate |
| `src/lib/gmail/client.ts` (add + test) | `getMessageBody` — full message → text/plain |
| `src/lib/sync/parse.ts` | `parseUserEmails(user, cap)` orchestration |
| `src/app/api/cron/route.ts` (modify) | per user: ingest then parse |

---

## Task 1: Application matcher (pure, TDD)

**Files:**
- Create: `src/lib/sync/matcher.ts`, `src/lib/sync/matcher.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/sync/matcher.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { findMatchingApplication } from "./matcher";

const apps = [
  { id: "app-1", company_name: "Acme Corp", role_title: "Software Engineer" },
  { id: "app-2", company_name: "Globex", role_title: null },
];

describe("findMatchingApplication", () => {
  it("matches the same company + role regardless of case/whitespace", () => {
    expect(
      findMatchingApplication({ company: "  acme   corp ", role: "SOFTWARE engineer" }, apps),
    ).toBe("app-1");
  });

  it("does not match a different role at the same company", () => {
    expect(
      findMatchingApplication({ company: "Acme Corp", role: "Product Manager" }, apps),
    ).toBeNull();
  });

  it("matches when both roles are absent", () => {
    expect(findMatchingApplication({ company: "globex", role: null }, apps)).toBe("app-2");
  });

  it("returns null when the company is unknown", () => {
    expect(findMatchingApplication({ company: "Initech", role: null }, apps)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `npm test`
Expected: FAIL — cannot resolve `./matcher`.

- [ ] **Step 3: Create `src/lib/sync/matcher.ts`**

```ts
export interface ParsedKey {
  company: string;
  role: string | null;
}

export interface MatchableApplication {
  id: string;
  company_name: string;
  role_title: string | null;
}

function normalize(value: string | null): string {
  return (value ?? "").toLowerCase().trim().replace(/\s+/g, " ");
}

// Matches an email's parsed company/role against existing applications. Null
// and empty roles normalize identically, so a missing role still matches.
export function findMatchingApplication(
  parsed: ParsedKey,
  apps: MatchableApplication[],
): string | null {
  const company = normalize(parsed.company);
  const role = normalize(parsed.role);
  const match = apps.find(
    (a) => normalize(a.company_name) === company && normalize(a.role_title) === role,
  );
  return match?.id ?? null;
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/sync/matcher.ts src/lib/sync/matcher.test.ts
git commit -m "feat: add application matcher"
```

---

## Task 2: LLM output schema (Zod, TDD)

**Files:**
- Create: `src/lib/llm/schema.ts`, `src/lib/llm/schema.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/llm/schema.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { parsedEmailSchema } from "./schema";

describe("parsedEmailSchema", () => {
  it("accepts a valid parsed email", () => {
    const result = parsedEmailSchema.safeParse({
      is_application: true,
      company: "Acme",
      role: "Engineer",
      status: "interview",
    });
    expect(result.success).toBe(true);
  });

  it("accepts nulls for company/role/status", () => {
    const result = parsedEmailSchema.safeParse({
      is_application: false,
      company: null,
      role: null,
      status: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid status value", () => {
    const result = parsedEmailSchema.safeParse({
      is_application: true,
      company: "Acme",
      role: null,
      status: "pending",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing is_application field", () => {
    const result = parsedEmailSchema.safeParse({ company: "Acme", role: null, status: null });
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `npm test`
Expected: FAIL — cannot resolve `./schema`.

- [ ] **Step 3: Create `src/lib/llm/schema.ts`**

```ts
import { z } from "zod";

// Runtime list (Zod needs it); mirrors the applications.status CHECK in 0001.
export const APPLICATION_STATUSES = [
  "applied",
  "screening",
  "interview",
  "offer",
  "rejected",
  "ghosted",
  "withdrawn",
] as const;

export const parsedEmailSchema = z.object({
  is_application: z.boolean(),
  company: z.string().nullable(),
  role: z.string().nullable(),
  status: z.enum(APPLICATION_STATUSES).nullable(),
});

export type ParsedEmail = z.infer<typeof parsedEmailSchema>;
```

- [ ] **Step 4: Run test, expect pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/llm/schema.ts src/lib/llm/schema.test.ts
git commit -m "feat: add LLM parsed-email zod schema"
```

---

## Task 3: LLM parse-email (mocked-fetch tests)

**Files:**
- Create: `src/lib/llm/parse-email.ts`, `src/lib/llm/parse-email.test.ts`

*(Depends on Task 2 schema.)*

- [ ] **Step 1: Write the failing test `src/lib/llm/parse-email.test.ts`**

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseEmail } from "./parse-email";

afterEach(() => vi.restoreAllMocks());

function completion(content: string) {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status: 200 },
  );
}

describe("parseEmail", () => {
  it("returns the validated parsed object", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        completion(
          JSON.stringify({
            is_application: true,
            company: "Acme",
            role: "Engineer",
            status: "interview",
          }),
        ),
      ),
    );
    await expect(
      parseEmail({ from: "a@acme.com", subject: "Interview", body: "..." }),
    ).resolves.toEqual({
      is_application: true,
      company: "Acme",
      role: "Engineer",
      status: "interview",
    });
  });

  it("throws when the model content is not valid JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => completion("not json")));
    await expect(
      parseEmail({ from: "a@acme.com", subject: "x", body: "y" }),
    ).rejects.toThrow();
  });

  it("throws on a non-OK HTTP status", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    await expect(
      parseEmail({ from: "a@acme.com", subject: "x", body: "y" }),
    ).rejects.toThrow(/500/);
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `npm test`
Expected: FAIL — cannot resolve `./parse-email`.

- [ ] **Step 3: Create `src/lib/llm/parse-email.ts`**

```ts
import "server-only";
import { serverEnv } from "@/lib/env.server";
import { APPLICATION_STATUSES, parsedEmailSchema, type ParsedEmail } from "@/lib/llm/schema";

const MAX_BODY_CHARS = 4000;

const SYSTEM_PROMPT = `You classify and extract data from an email that may relate to the recipient's own job application.
Return JSON ONLY with exactly this shape:
{"is_application": boolean, "company": string|null, "role": string|null, "status": ${APPLICATION_STATUSES.join("|")} | null}
Rules:
- company is the HIRING company, never the ATS vendor (e.g. Greenhouse, Lever, Workday).
- role is the job title if present, else null.
- status is the current application stage, else null.
- If the email is not about the recipient's own job application, set is_application=false and the rest null.`;

export interface ParseEmailInput {
  from: string;
  subject: string;
  body: string;
}

export async function parseEmail(input: ParseEmailInput): Promise<ParsedEmail> {
  const userContent = `From: ${input.from}\nSubject: ${input.subject}\n\n${input.body.slice(0, MAX_BODY_CHARS)}`;

  const res = await fetch(`${serverEnv.LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${serverEnv.LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: serverEnv.LLM_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`LLM request failed (${res.status})`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("LLM returned no content");
  }

  return parsedEmailSchema.parse(JSON.parse(content));
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/llm/parse-email.ts src/lib/llm/parse-email.test.ts
git commit -m "feat: add LLM email parser via Groq"
```

---

## Task 4: Gmail message body fetch (mocked-fetch tests)

**Files:**
- Modify: `src/lib/gmail/client.ts`
- Create: `src/lib/gmail/body.test.ts`

- [ ] **Step 1: Write the failing test `src/lib/gmail/body.test.ts`**

```ts
import { afterEach, describe, expect, it, vi } from "vitest";
import { getMessageBody } from "./client";

afterEach(() => vi.restoreAllMocks());

describe("getMessageBody", () => {
  it("extracts and decodes the text/plain part of a multipart message", async () => {
    const plain = Buffer.from("Hello body", "utf8").toString("base64url");
    const body = {
      payload: {
        mimeType: "multipart/alternative",
        parts: [
          { mimeType: "text/html", body: { data: Buffer.from("<p>x</p>").toString("base64url") } },
          { mimeType: "text/plain", body: { data: plain } },
        ],
      },
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
    await expect(getMessageBody("token", "id")).resolves.toBe("Hello body");
  });

  it("handles a single-part text/plain message", async () => {
    const plain = Buffer.from("Single part", "utf8").toString("base64url");
    const body = { payload: { mimeType: "text/plain", body: { data: plain } } };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
    await expect(getMessageBody("token", "id")).resolves.toBe("Single part");
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `npm test`
Expected: FAIL — `getMessageBody` is not exported.

- [ ] **Step 3: Append to `src/lib/gmail/client.ts`** (keep existing exports; add below them)

```ts
interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

function decodeBase64Url(data: string): string {
  return Buffer.from(data, "base64url").toString("utf8");
}

function extractPlainText(part?: GmailPart): string {
  if (!part) return "";
  if (part.mimeType === "text/plain" && part.body?.data) {
    return decodeBase64Url(part.body.data);
  }
  for (const child of part.parts ?? []) {
    const text = extractPlainText(child);
    if (text) return text;
  }
  if (part.body?.data && !part.parts) {
    return decodeBase64Url(part.body.data);
  }
  return "";
}

export async function getMessageBody(
  accessToken: string,
  id: string,
): Promise<string> {
  const url = new URL(`${GMAIL_BASE}/messages/${id}`);
  url.searchParams.set("format", "full");

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Gmail get body failed (${res.status})`);
  }

  const data = (await res.json()) as { payload?: GmailPart };
  return extractPlainText(data.payload);
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/gmail/client.ts src/lib/gmail/body.test.ts
git commit -m "feat: add gmail message body extraction"
```

---

## Task 5: Parse orchestration

**Files:**
- Create: `src/lib/sync/parse.ts`

*(Integration glue over Tasks 1–4 + admin client; verified by tsc/build.)*

- [ ] **Step 1: Create `src/lib/sync/parse.ts`**

```ts
import "server-only";
import { getAccessToken, InvalidGrantError } from "@/lib/gmail/auth";
import { getMessageBody } from "@/lib/gmail/client";
import { parseEmail } from "@/lib/llm/parse-email";
import { findMatchingApplication } from "@/lib/sync/matcher";
import { createAdminClient } from "@/lib/supabase/admin";
import type { IngestableUser } from "@/lib/sync/ingest";

export interface ParseResult {
  userId: string;
  parsed: number;
  applicationsCreated: number;
  eventsAdded: number;
  reauthRequired?: boolean;
  error?: string;
}

export async function parseUserEmails(
  user: IngestableUser,
  cap = 15,
): Promise<ParseResult> {
  const admin = createAdminClient();
  const empty: ParseResult = {
    userId: user.id,
    parsed: 0,
    applicationsCreated: 0,
    eventsAdded: 0,
  };

  let accessToken: string;
  try {
    accessToken = await getAccessToken(user.google_token);
  } catch (e) {
    if (e instanceof InvalidGrantError) {
      console.warn(`[parse] reauth required for user ${user.id}`);
      await admin.from("users").update({ google_token: null }).eq("id", user.id);
      return { ...empty, reauthRequired: true };
    }
    return { ...empty, error: String(e) };
  }

  const { data: emails } = await admin
    .from("emails")
    .select("id, gmail_message_id, from_address, subject, received_at")
    .eq("user_id", user.id)
    .eq("parsed", false)
    .order("received_at", { ascending: true })
    .limit(cap);

  const { data: existingApps } = await admin
    .from("applications")
    .select("id, company_name, role_title")
    .eq("user_id", user.id);

  const apps = existingApps ?? [];
  let parsed = 0;
  let applicationsCreated = 0;
  let eventsAdded = 0;

  for (const email of emails ?? []) {
    try {
      const body = await getMessageBody(accessToken, email.gmail_message_id);
      const result = await parseEmail({
        from: email.from_address ?? "",
        subject: email.subject ?? "",
        body,
      });

      if (!result.is_application || !result.company) {
        await admin.from("emails").update({ parsed: true }).eq("id", email.id);
        parsed += 1;
        continue;
      }

      let appId = findMatchingApplication(
        { company: result.company, role: result.role },
        apps,
      );

      if (!appId) {
        const { data: created, error } = await admin
          .from("applications")
          .insert({
            user_id: user.id,
            company_name: result.company,
            role_title: result.role,
            status: result.status ?? "applied",
            source: "email",
            applied_at: email.received_at,
          })
          .select("id")
          .single();
        if (error || !created) {
          throw new Error(`insert application failed: ${error?.message}`);
        }
        appId = created.id;
        apps.push({ id: appId, company_name: result.company, role_title: result.role });
        applicationsCreated += 1;
      } else if (result.status) {
        await admin.from("applications").update({ status: result.status }).eq("id", appId);
      }

      await admin.from("application_events").insert({
        application_id: appId,
        event_type: result.status ? "status_change" : "email_received",
        status: result.status,
        occurred_at: email.received_at ?? undefined,
      });
      eventsAdded += 1;

      await admin
        .from("emails")
        .update({ parsed: true, application_id: appId })
        .eq("id", email.id);
      parsed += 1;
    } catch (e) {
      // Leave parsed=false so this email is retried on the next run.
      console.warn(`[parse] failed to parse email ${email.id} for user ${user.id}:`, e);
    }
  }

  return { userId: user.id, parsed, applicationsCreated, eventsAdded };
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit && npm run lint && npm test`
Expected: no type errors, lint clean, all existing tests still green. If a Supabase insert/update type error appears, do NOT edit `database.types.ts`; report BLOCKED with the message.

- [ ] **Step 3: Commit**

```bash
git add src/lib/sync/parse.ts
git commit -m "feat: add per-user email parse orchestration"
```

---

## Task 6: Wire parsing into the cron

**Files:**
- Modify: `src/app/api/cron/route.ts`

- [ ] **Step 1: Replace `src/app/api/cron/route.ts`** with the ingest+parse version

```ts
import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env.server";
import { ingestUserEmails, type IngestResult } from "@/lib/sync/ingest";
import { parseUserEmails, type ParseResult } from "@/lib/sync/parse";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  // Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` when CRON_SECRET is set.
  if (request.headers.get("authorization") !== `Bearer ${serverEnv.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: users, error } = await admin
    .from("users")
    .select("id, google_token, last_synced_at")
    .not("google_token", "is", null);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const results: { ingest: IngestResult; parse: ParseResult }[] = [];
  for (const user of users ?? []) {
    if (!user.google_token) continue;
    const u = {
      id: user.id,
      google_token: user.google_token,
      last_synced_at: user.last_synced_at,
    };
    try {
      const ingest = await ingestUserEmails(u);
      // Ingest may have nulled a dead token; skip parsing that user this run.
      const parse: ParseResult = ingest.reauthRequired
        ? {
            userId: u.id,
            parsed: 0,
            applicationsCreated: 0,
            eventsAdded: 0,
            reauthRequired: true,
          }
        : await parseUserEmails(u);
      results.push({ ingest, parse });
    } catch (e) {
      results.push({
        ingest: { userId: u.id, fetched: 0, stored: 0, error: String(e) },
        parse: { userId: u.id, parsed: 0, applicationsCreated: 0, eventsAdded: 0, error: String(e) },
      });
    }
  }

  return NextResponse.json({ ok: true, results });
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: all green; `/api/cron` still listed.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/cron/route.ts
git commit -m "feat: run email parsing after ingestion in cron"
```

---

## Task 7: Full verification + manual E2E handoff

**Files:** none (verification only)

- [ ] **Step 1: Run all automated checks**

```bash
cd "/Users/bagusdeva/Documents/Personal Projects/job-tracker"
npm test && npx tsc --noEmit && npm run lint && npm run build
```
Expected: matcher/schema/parse-email/body tests pass; tsc, lint, build all green.

- [ ] **Step 2: Confirm a clean tree**

Run: `git status --short`
Expected: empty.

- [ ] **Step 3: Hand off manual E2E**

With a signed-in user that has ingested emails (`parsed=false`) and `.env.local` populated (incl. `LLM_API_KEY`/`LLM_BASE_URL`/`LLM_MODEL` and `CRON_SECRET`), call `/api/cron` with the bearer secret and confirm:
- `applications` rows are created (company is the hiring company, not the ATS vendor); each has a `status`.
- `application_events` rows appear with `occurred_at` = the email's `received_at`.
- The processed emails have `parsed=true` and `application_id` set (for application emails).
- A follow-up email for the same company+role adds an `application_event` rather than a new `applications` row.
- A second cron run does not re-process already-parsed emails.

(The user runs the HTTP call; the assistant does not, since it needs the real secret.)

---

## Self-Review

**Spec coverage:**
- LLM client (raw fetch, json_object, Zod) → Task 3 ✓
- Match key company+role normalized → Task 1 ✓
- Status policy (ASC order, newest wins) → Task 5 query `order received_at asc` + update ✓
- Orchestration (cron ingest then parse) → Task 6 ✓
- Rate-limit cap (15/run) → Task 5 `cap = 15` ✓
- Body re-fetch + truncate, not persisted → Task 4 + Task 3 `MAX_BODY_CHARS` ✓
- False positives (`is_application=false` → mark parsed, no app) → Task 5 ✓
- Error handling (per-email isolation, invalid_grant, schema-invalid throws) → Task 5 + Task 3 ✓
- Testing (TDD pure + mocked fetch) + verification → Tasks 1–4, 7 ✓

**Placeholder scan:** none — every code step is complete.

**Type/name consistency:** `findMatchingApplication`/`ParsedKey`/`MatchableApplication` (T1) used in T5. `parsedEmailSchema`/`ParsedEmail`/`APPLICATION_STATUSES` (T2) used in T3. `parseEmail`/`ParseEmailInput` (T3) used in T5. `getMessageBody` (T4) used in T5. `parseUserEmails`/`ParseResult` (T5) used in T6. `IngestableUser`/`IngestResult` reused from Phase 4a. `applications`/`application_events`/`emails` columns match migration `0001`.
