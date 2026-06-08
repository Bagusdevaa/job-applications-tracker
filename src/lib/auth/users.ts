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
