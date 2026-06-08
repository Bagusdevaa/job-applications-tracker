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
