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
  if (!user.email) {
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  try {
    await upsertUserFromSession({
      id: user.id,
      email: user.email,
      name:
        (user.user_metadata?.full_name as string | undefined) ??
        (user.user_metadata?.name as string | undefined) ??
        null,
      googleRefreshToken: refreshToken,
    });
  } catch (e) {
    // Log (never the token) so a bootstrap failure is visible, not swallowed.
    console.error("[auth/callback] user bootstrap failed:", e);
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
