# Phase 3 — Auth & Gmail OAuth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a user sign in with Google via Supabase Auth, capture the `gmail.readonly` refresh token, encrypt it, store it in `public.users`, and protect the app with session middleware plus a minimal authenticated page and sign-out.

**Architecture:** Supabase Auth Google provider (PKCE) requests Gmail scope with `access_type=offline` + `prompt=consent`. The `/api/auth/callback` route exchanges the code, captures `provider_refresh_token`, encrypts it (AES-256-GCM), and upserts the user via the service-role client. `@supabase/ssr` middleware refreshes the session and guards routes.

**Tech Stack:** Next.js 16 (App Router), `@supabase/ssr`, `@supabase/supabase-js`, `node:crypto`, Vitest, TypeScript.

**Testing:** Vitest (node env). The crypto module is built **test-first (TDD)**. OAuth/middleware/page tasks are verified with `npx tsc --noEmit` + `npm run lint` + `npm run build`; full sign-in E2E is a manual user step (needs real Google credentials).

**Commit style:** simple conventional commits, NO `Co-Authored-By` trailer.

**Parallelism:** T1→T2 sequential (T2 needs the cipher). T3 and T4 are independent. T5 needs T2. T6 needs T4's sign-in plumbing conventions. T7 is last.

---

## File Structure

| File | Responsibility |
|---|---|
| `vitest.config.ts` | Vitest config (node env, `@/*` alias) |
| `src/lib/crypto/token-cipher.ts` (+ `.test.ts`) | Pure AES-256-GCM encrypt/decrypt |
| `src/lib/auth/users.ts` | Encrypt token + upsert `public.users` (service role) |
| `src/lib/supabase/middleware.ts` | `updateSession` (session refresh + route guard) |
| `src/middleware.ts` | Next middleware entry + matcher |
| `src/components/auth/sign-in-button.tsx` | Client "Sign in with Google" button |
| `src/components/auth/sign-out-button.tsx` | Form posting to signout route |
| `src/app/login/page.tsx` | Public login page (shows `?error=`) |
| `src/app/dashboard/page.tsx` | Protected placeholder showing the user |
| `src/app/api/auth/callback/route.ts` | OAuth callback: exchange + store token |
| `src/app/api/auth/signout/route.ts` | Sign out + redirect to `/login` |
| `src/app/page.tsx` (modify) | Redirect by auth state |

---

## Task 1: Vitest + token cipher (TDD)

**Files:**
- Create: `vitest.config.ts`, `src/lib/crypto/token-cipher.ts`, `src/lib/crypto/token-cipher.test.ts`
- Modify: `package.json`

- [ ] **Step 1: Install Vitest and add scripts**

```bash
cd "/Users/bagusdeva/Documents/Personal Projects/job-tracker"
npm install -D vitest
```
Then add to `package.json` `"scripts"`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 2: Create `vitest.config.ts`**

```ts
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
```

- [ ] **Step 3: Write the failing test `src/lib/crypto/token-cipher.test.ts`**

```ts
import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "./token-cipher";

const key = randomBytes(32).toString("base64");

describe("token-cipher", () => {
  it("round-trips plaintext back to the original", () => {
    const secret = "1//0gFAKE_google_refresh_token";
    expect(decryptToken(encryptToken(secret, key), key)).toBe(secret);
  });

  it("produces a different ciphertext each call (random IV)", () => {
    expect(encryptToken("same", key)).not.toBe(encryptToken("same", key));
  });

  it("throws when the ciphertext is tampered with", () => {
    const bytes = Buffer.from(encryptToken("tamper-me", key), "base64");
    bytes[bytes.length - 1] ^= 0x01;
    expect(() => decryptToken(bytes.toString("base64"), key)).toThrow();
  });

  it("throws when decrypting with the wrong key", () => {
    const enc = encryptToken("secret", key);
    expect(() => decryptToken(enc, randomBytes(32).toString("base64"))).toThrow();
  });

  it("rejects a key that is not 32 bytes", () => {
    expect(() => encryptToken("x", randomBytes(16).toString("base64"))).toThrow();
  });
});
```

- [ ] **Step 4: Run the test, expect failure**

Run: `npm test`
Expected: FAIL — cannot resolve `./token-cipher` (module not created yet).

- [ ] **Step 5: Implement `src/lib/crypto/token-cipher.ts`**

```ts
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const KEY_BYTES = 32;

function loadKey(keyBase64: string): Buffer {
  const key = Buffer.from(keyBase64, "base64");
  if (key.length !== KEY_BYTES) {
    throw new Error(
      `Encryption key must be ${KEY_BYTES} bytes; got ${key.length}.`,
    );
  }
  return key;
}

// Returns base64( iv(12) || authTag(16) || ciphertext ).
export function encryptToken(plaintext: string, keyBase64: string): string {
  const key = loadKey(keyBase64);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64");
}

export function decryptToken(payloadBase64: string, keyBase64: string): string {
  const key = loadKey(keyBase64);
  const payload = Buffer.from(payloadBase64, "base64");
  const iv = payload.subarray(0, IV_BYTES);
  const authTag = payload.subarray(IV_BYTES, IV_BYTES + AUTH_TAG_BYTES);
  const ciphertext = payload.subarray(IV_BYTES + AUTH_TAG_BYTES);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString(
    "utf8",
  );
}
```

- [ ] **Step 6: Run the test, expect pass**

Run: `npm test`
Expected: PASS — 5 tests green.

- [ ] **Step 7: Commit**

```bash
git add vitest.config.ts package.json package-lock.json src/lib/crypto
git commit -m "feat: add AES-256-GCM token cipher with vitest"
```

---

## Task 2: User bootstrap helper

**Files:**
- Create: `src/lib/auth/users.ts`

- [ ] **Step 1: Write `src/lib/auth/users.ts`**

```ts
import "server-only";
import { encryptToken } from "@/lib/crypto/token-cipher";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

interface BootstrapInput {
  id: string;
  email: string;
  name: string | null;
  googleRefreshToken: string;
}

// Encrypts the Google refresh token and upserts the public.users row. Uses the
// service-role client because the users table has no INSERT policy by design.
export async function upsertUserFromSession(
  input: BootstrapInput,
): Promise<void> {
  const encrypted = encryptToken(
    input.googleRefreshToken,
    serverEnv.TOKEN_ENCRYPTION_KEY,
  );

  const admin = createAdminClient();
  const { error } = await admin.from("users").upsert(
    {
      id: input.id,
      email: input.email,
      name: input.name,
      google_token: encrypted,
    },
    { onConflict: "id" },
  );

  if (error) {
    throw new Error(`Failed to upsert user ${input.id}: ${error.message}`);
  }
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `npx tsc --noEmit`
Expected: no errors. (The `users` Insert type from the regenerated `Database` accepts these fields.)

- [ ] **Step 3: Commit**

```bash
git add src/lib/auth/users.ts
git commit -m "feat: add encrypted user bootstrap helper"
```

---

## Task 3: Session middleware + route protection

**Files:**
- Create: `src/lib/supabase/middleware.ts`, `src/middleware.ts`

- [ ] **Step 1: Write `src/lib/supabase/middleware.ts`**

```ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { clientEnv } from "@/lib/env";

const PUBLIC_PATHS = ["/login", "/api/auth/callback", "/api/health"];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Do NOT run code between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}
```

- [ ] **Step 2: Write `src/middleware.ts`**

```ts
import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors, lint clean.

- [ ] **Step 4: Commit**

```bash
git add src/lib/supabase/middleware.ts src/middleware.ts
git commit -m "feat: add supabase session middleware and route protection"
```

---

## Task 4: Login page + sign-in button

**Files:**
- Create: `src/components/auth/sign-in-button.tsx`, `src/app/login/page.tsx`

- [ ] **Step 1: Write `src/components/auth/sign-in-button.tsx`**

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function SignInButton() {
  const handleSignIn = async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback`,
        scopes: "https://www.googleapis.com/auth/gmail.readonly",
        queryParams: { access_type: "offline", prompt: "consent" },
      },
    });
  };

  return <Button onClick={handleSignIn}>Sign in with Google</Button>;
}
```

- [ ] **Step 2: Write `src/app/login/page.tsx`**

```tsx
import { SignInButton } from "@/components/auth/sign-in-button";

const ERROR_MESSAGES: Record<string, string> = {
  auth: "Sign-in failed. Please try again.",
  missing_gmail_consent:
    "We need Gmail read access to track your applications. Please approve it.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = error
    ? (ERROR_MESSAGES[error] ?? "Something went wrong.")
    : null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-3xl font-bold">Job Tracker</h1>
      <p className="text-muted-foreground">
        Sign in to track your job applications from Gmail.
      </p>
      {message ? <p className="text-sm text-red-600">{message}</p> : null}
      <SignInButton />
    </main>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors, lint clean.

- [ ] **Step 4: Commit**

```bash
git add src/components/auth/sign-in-button.tsx src/app/login/page.tsx
git commit -m "feat: add login page and Google sign-in button"
```

---

## Task 5: OAuth callback route

**Files:**
- Create: `src/app/api/auth/callback/route.ts`

*(Depends on Task 2 `upsertUserFromSession`.)*

- [ ] **Step 1: Write `src/app/api/auth/callback/route.ts`**

```ts
import { NextResponse } from "next/server";
import { upsertUserFromSession } from "@/lib/auth/users";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session) {
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  // Supabase returns the Google refresh token exactly once, here. Persist it
  // (encrypted) before anything else, or the user must re-consent.
  const refreshToken = data.session.provider_refresh_token;
  if (!refreshToken) {
    return NextResponse.redirect(`${origin}/login?error=missing_gmail_consent`);
  }

  const { user } = data.session;
  try {
    await upsertUserFromSession({
      id: user.id,
      email: user.email ?? "",
      name:
        (user.user_metadata?.full_name as string | undefined) ??
        (user.user_metadata?.name as string | undefined) ??
        null,
      googleRefreshToken: refreshToken,
    });
  } catch {
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
```

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors, lint clean.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/auth/callback/route.ts
git commit -m "feat: add OAuth callback that stores encrypted gmail token"
```

---

## Task 6: Sign-out, dashboard, and home redirect

**Files:**
- Create: `src/app/api/auth/signout/route.ts`, `src/components/auth/sign-out-button.tsx`, `src/app/dashboard/page.tsx`
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Write `src/app/api/auth/signout/route.ts`**

```ts
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { origin } = new URL(request.url);
  const supabase = await createClient();
  await supabase.auth.signOut();
  // 303 so the browser follows with a GET.
  return NextResponse.redirect(`${origin}/login`, { status: 303 });
}
```

- [ ] **Step 2: Write `src/components/auth/sign-out-button.tsx`**

```tsx
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  return (
    <form action="/api/auth/signout" method="post">
      <Button type="submit" variant="outline">
        Sign out
      </Button>
    </form>
  );
}
```

- [ ] **Step 3: Write `src/app/dashboard/page.tsx`**

```tsx
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <p className="text-muted-foreground">Signed in as {user.email}</p>
      <SignOutButton />
    </main>
  );
}
```

- [ ] **Step 4: Replace `src/app/page.tsx`**

```tsx
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  redirect(user ? "/dashboard" : "/login");
}
```

- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: all green. Routes `/login`, `/dashboard`, `/api/auth/callback`, `/api/auth/signout` appear in the build output.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/auth/signout/route.ts src/components/auth/sign-out-button.tsx src/app/dashboard/page.tsx src/app/page.tsx
git commit -m "feat: add sign-out, dashboard placeholder, and home redirect"
```

---

## Task 7: Full verification + manual E2E handoff

**Files:** none (verification only)

- [ ] **Step 1: Run all automated checks**

```bash
cd "/Users/bagusdeva/Documents/Personal Projects/job-tracker"
npm test && npx tsc --noEmit && npm run lint && npm run build
```
Expected: 5 crypto tests pass; tsc, lint, build all green.

- [ ] **Step 2: Confirm a clean tree**

Run: `git status --short`
Expected: empty.

- [ ] **Step 3: Hand off the manual setup + E2E to the user**

The user must complete the console/dashboard setup (Google Cloud OAuth client + Gmail API + consent screen scope `gmail.readonly` + redirect URI `https://vpianmptoycbapgsldti.supabase.co/auth/v1/callback`; Supabase Auth → Providers → Google enabled with client id/secret; Supabase redirect URL `http://localhost:3000/api/auth/callback`; `.env.local` filled including `TOKEN_ENCRYPTION_KEY`). Then run `npm run dev` and verify:
- Visiting `/` while signed out redirects to `/login`.
- "Sign in with Google" → consent screen lists Gmail read access → returns to `/dashboard` showing the email.
- A `public.users` row exists with a non-null `google_token` (encrypted, not plaintext).
- "Sign out" returns to `/login`; visiting `/dashboard` while signed out redirects to `/login`.

---

## Self-Review

**Spec coverage:**
- §Division of labor (handoff) → Task 7 Step 3 ✓
- §1 token cipher (TDD) → Task 1 ✓
- §2 sign-in `/login` → Task 4 ✓
- §3 callback (exchange, missing-token guard, encrypt, upsert) → Task 5 + Task 2 ✓
- §4 session middleware + route protection → Task 3 ✓
- §5 dashboard, `/` redirect, sign-out → Task 6 ✓
- §6 error handling (error query params, decrypt throws) → Task 4 (messages) + Task 5 (redirects) ✓
- §7 file structure → Tasks 1–6 cover every path ✓
- §8 verification + manual E2E → Task 7 ✓

**Placeholder scan:** none — every code step is complete.

**Type/name consistency:** `upsertUserFromSession` / `BootstrapInput` (Task 2) match the call in Task 5. `encryptToken`/`decryptToken` (Task 1) match the import in Task 2. `updateSession` (Task 3) matches `src/middleware.ts`. `SignInButton` (Task 4) and `SignOutButton` (Task 6) match their page imports. `createClient` is imported from `@/lib/supabase/server` (server) and `@/lib/supabase/client` (browser) consistently with Phase 1.
