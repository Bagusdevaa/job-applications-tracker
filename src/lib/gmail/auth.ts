import "server-only";
import { decryptToken } from "@/lib/crypto/token-cipher";
import { serverEnv } from "@/lib/env.server";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

// Thrown when Google rejects the stored refresh token (revoked/expired). The
// caller nulls the stored token so the user is prompted to reconnect.
export class InvalidGrantError extends Error {
  constructor() {
    super("Google rejected the refresh token (invalid_grant)");
    this.name = "InvalidGrantError";
  }
}

export async function getAccessToken(
  encryptedRefreshToken: string,
): Promise<string> {
  const refreshToken = decryptToken(
    encryptedRefreshToken,
    serverEnv.TOKEN_ENCRYPTION_KEY,
  );

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: serverEnv.GOOGLE_CLIENT_ID,
      client_secret: serverEnv.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (body.error === "invalid_grant") {
      throw new InvalidGrantError();
    }
    throw new Error(`Google token refresh failed (${res.status})`);
  }

  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}
