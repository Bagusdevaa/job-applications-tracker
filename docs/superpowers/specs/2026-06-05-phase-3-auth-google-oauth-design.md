# Phase 3 — Auth & Gmail OAuth Design

**Date:** 2026-06-05
**Status:** Approved
**Branch:** `feat/auth-google-oauth` (stacked on `feat/database-setup`)
**Scope:** Sign in with Google via Supabase Auth, capturing a Gmail
(`gmail.readonly`) refresh token, encrypting it, and storing it in
`public.users`. Plus session middleware, route protection, a minimal protected
page, and sign-out. Using the token to read Gmail is Phase 4; the real
dashboard is Phase 5.

## Decisions (locked during brainstorming)

| Aspect | Decision |
|---|---|
| Auth architecture | Supabase Auth Google provider (PKCE), with `gmail.readonly` scope + offline access |
| Refresh token source | `provider_refresh_token` from `exchangeCodeForSession` at the callback |
| Token storage | AES-256-GCM encrypted, stored in `users.google_token` |
| Testing | Vitest, **TDD** the crypto module |
| Crypto coupling | Pure functions taking the key as an argument (no env import) for testability |
| Pages | `/login` (public), `/dashboard` (protected placeholder), `/` redirects by auth |

## Three guarantees (confirmed correct)

1. **`access_type=offline` + `prompt=consent` are mandatory.** Google only
   returns a refresh token for offline access, and only on first consent unless
   `prompt=consent` forces it every time. Without them, later logins yield no
   refresh token and the cron cannot read Gmail.
2. **Capture `provider_refresh_token` at the callback and encrypt + store it
   immediately.** Supabase hands it back exactly once (at
   `exchangeCodeForSession`) and does NOT auto-refresh the Google token. The
   callback persists it (encrypted) to `users.google_token` before doing
   anything else.
3. **Supabase session refresh ≠ Google token refresh.** In Phase 4 the cron
   uses `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` + the stored refresh token,
   hitting Google's token endpoint directly to mint fresh Gmail access tokens.
   Both env vars stay in `.env.local` even though the same Google client is also
   registered in the Supabase dashboard.

## Division of labor (handoff, like Phase 2)

**User (manual console/dashboard):**
- **Google Cloud Console:** create an OAuth 2.0 Client (Web type); enable the
  Gmail API; configure the OAuth consent screen with scope `gmail.readonly` and
  add test users; set authorized redirect URI to
  `https://vpianmptoycbapgsldti.supabase.co/auth/v1/callback`. Copy the client
  id + secret.
- **Supabase dashboard:** Auth → Providers → Google → enable and paste the
  client id/secret. Auth → URL Configuration → Site URL `http://localhost:3000`
  and add redirect URL `http://localhost:3000/api/auth/callback`.
- **`.env.local`:** fill `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback`, and
  `TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`).

**Assistant (code):** everything in the sections below.

## 1. Token cipher — `src/lib/crypto/token-cipher.ts` (TDD first)

Pure functions; the key is passed in (no env import) so tests need no
environment:
- `encryptToken(plaintext: string, keyBase64: string): string`
- `decryptToken(ciphertext: string, keyBase64: string): string`

AES-256-GCM via `node:crypto`. Random 12-byte IV per call. Output is base64 of
`iv (12) || authTag (16) || ciphertext`. Tampering or a wrong key throws on
decrypt. A thin caller (the callback / `users.ts`) supplies
`serverEnv.TOKEN_ENCRYPTION_KEY`, keeping the cipher decoupled.

**Tests (`token-cipher.test.ts`):** round-trip equals original; two encryptions
of the same input differ (random IV); a tampered ciphertext throws; a wrong key
throws.

## 2. Sign-in — `/login` (public)

A client component with a "Sign in with Google" button calling:
```ts
supabase.auth.signInWithOAuth({
  provider: "google",
  options: {
    redirectTo: `${origin}/api/auth/callback`,
    scopes: "https://www.googleapis.com/auth/gmail.readonly",
    queryParams: { access_type: "offline", prompt: "consent" },
  },
});
```
The page also reads an `?error=` query param to show a friendly message.

## 3. Callback — `GET /api/auth/callback`

Strict order:
1. `exchangeCodeForSession(code)` (cookie-based server client) → session +
   `provider_refresh_token`.
2. If `provider_refresh_token` is missing → redirect
   `/login?error=missing_gmail_consent` (do not continue).
3. Encrypt the refresh token (token-cipher + `serverEnv.TOKEN_ENCRYPTION_KEY`).
4. Upsert `public.users` via the **service-role admin client** (the `users`
   table intentionally has no INSERT policy): `id`, `email`, `name`,
   `google_token` (encrypted). Leave `last_synced_at` untouched.
5. Redirect to `/dashboard`. Any error → `/login?error=auth`.

`src/lib/auth/users.ts` holds `upsertUserFromSession(...)` (single
responsibility), used by the callback.

## 4. Session middleware — `src/middleware.ts` + `src/lib/supabase/middleware.ts`

Standard `@supabase/ssr` pattern: refresh the session on each request (writing
refreshed cookies via `NextResponse`), then enforce route protection:
- Unauthenticated request to a protected route → redirect `/login`.
- Authenticated request to `/login` → redirect `/dashboard`.
- Public paths: `/login`, `/api/auth/callback`, `/api/health`, and static
  assets (matched by the middleware `matcher`).

## 5. Pages & sign-out

- `/dashboard` (protected): placeholder showing "Signed in as {email}" plus a
  Sign out button. The real dashboard is Phase 5.
- `/` redirects to `/dashboard` if authenticated, else `/login`.
- Sign out: `POST /api/auth/signout` (or a server action) calling
  `supabase.auth.signOut()` then redirecting to `/login`.
- `src/components/auth/`: `SignInButton`, `SignOutButton` client components.

## 6. Error handling

- Callback: missing code / failed exchange / missing refresh token → redirect
  to `/login` with an `error` query param; the login page renders a friendly
  message.
- Decrypt failure (wrong/corrupt key) → throws; only relevant once Phase 4 sync
  reads the token.
- No plaintext token is ever logged or committed.

## 7. New file structure

```
src/
  middleware.ts
  lib/
    crypto/token-cipher.ts          (+ token-cipher.test.ts)
    auth/users.ts
    supabase/middleware.ts
  app/
    login/page.tsx
    dashboard/page.tsx
    api/auth/callback/route.ts
    api/auth/signout/route.ts
  components/auth/sign-in-button.tsx
  components/auth/sign-out-button.tsx
vitest.config.ts
```

## 8. Testing & verification (Definition of Done)

- **Vitest:** crypto tests pass (round-trip, random-IV uniqueness, tamper
  detection, wrong-key failure).
- `npx tsc --noEmit`, `npm run lint`, `npm run build` all green.
- **Manual E2E (user — needs real Google credentials):** Google sign-in →
  consent → lands on `/dashboard` showing the email → a `public.users` row has a
  non-null encrypted `google_token` → sign out works and protected routes
  redirect to `/login`.

## 9. Out of scope (later phases)

- Using the token to fetch Gmail and refresh the Google access token (Phase 4).
- The real dashboard UI (Phase 5).
