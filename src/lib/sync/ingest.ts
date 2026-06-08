import "server-only";
import { getAccessToken, InvalidGrantError } from "@/lib/gmail/auth";
import { getMessageMetadata, listMessageIds } from "@/lib/gmail/client";
import { isApplicationEmail } from "@/lib/gmail/pre-filter";
import { buildGmailQuery } from "@/lib/gmail/query";
import { createAdminClient } from "@/lib/supabase/admin";

const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;

export interface IngestableUser {
  id: string;
  google_token: string;
  last_synced_at: string | null;
}

export interface IngestResult {
  userId: string;
  fetched: number;
  stored: number;
  reauthRequired?: boolean;
  error?: string;
}

export async function ingestUserEmails(
  user: IngestableUser,
): Promise<IngestResult> {
  const admin = createAdminClient();
  const syncStartedAt = new Date();

  let accessToken: string;
  try {
    accessToken = await getAccessToken(user.google_token);
  } catch (e) {
    if (e instanceof InvalidGrantError) {
      // Dead token — null it so the user is prompted to reconnect; never crash.
      await admin.from("users").update({ google_token: null }).eq("id", user.id);
      return { userId: user.id, fetched: 0, stored: 0, reauthRequired: true };
    }
    return { userId: user.id, fetched: 0, stored: 0, error: String(e) };
  }

  const afterEpoch = user.last_synced_at
    ? Math.floor(new Date(user.last_synced_at).getTime() / 1000)
    : Math.floor(syncStartedAt.getTime() / 1000) - NINETY_DAYS_SECONDS;

  const ids = await listMessageIds(accessToken, buildGmailQuery({ afterEpoch }));

  let stored = 0;
  for (const id of ids) {
    const meta = await getMessageMetadata(accessToken, id);
    if (!isApplicationEmail({ from: meta.from, subject: meta.subject })) {
      continue;
    }
    const { error } = await admin.from("emails").upsert(
      {
        user_id: user.id,
        gmail_message_id: meta.gmailMessageId,
        from_address: meta.from,
        subject: meta.subject,
        received_at: meta.receivedAt,
        parsed: false,
      },
      { onConflict: "gmail_message_id", ignoreDuplicates: true },
    );
    if (!error) stored += 1;
  }

  await admin
    .from("users")
    .update({ last_synced_at: syncStartedAt.toISOString() })
    .eq("id", user.id);

  return { userId: user.id, fetched: ids.length, stored };
}
