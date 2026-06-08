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
    // Oldest first so the newest email's status wins. nullsFirst treats an
    // undated email as oldest, so it can't overwrite a newer dated status.
    .order("received_at", { ascending: true, nullsFirst: true })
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
