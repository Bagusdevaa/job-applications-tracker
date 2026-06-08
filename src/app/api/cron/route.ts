import { NextResponse } from "next/server";
import { serverEnv } from "@/lib/env.server";
import { ingestUserEmails, type IngestResult } from "@/lib/sync/ingest";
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

  const results: IngestResult[] = [];
  for (const user of users ?? []) {
    if (!user.google_token) continue;
    try {
      results.push(
        await ingestUserEmails({
          id: user.id,
          google_token: user.google_token,
          last_synced_at: user.last_synced_at,
        }),
      );
    } catch (e) {
      results.push({ userId: user.id, fetched: 0, stored: 0, error: String(e) });
    }
  }

  return NextResponse.json({ ok: true, results });
}
