import { NextResponse } from "next/server";
import { ingestUserEmails } from "@/lib/sync/ingest";
import { parseUserEmails } from "@/lib/sync/parse";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Read the encrypted token server-side, scoped to this authenticated user.
  const admin = createAdminClient();
  const { data: row } = await admin
    .from("users")
    .select("id, google_token, last_synced_at")
    .eq("id", user.id)
    .single();

  if (!row?.google_token) {
    return NextResponse.json({ error: "reconnect_required" }, { status: 409 });
  }

  const u = { id: row.id, google_token: row.google_token, last_synced_at: row.last_synced_at };
  const ingest = await ingestUserEmails(u);
  const parse = ingest.reauthRequired
    ? { userId: u.id, parsed: 0, applicationsCreated: 0, eventsAdded: 0, reauthRequired: true }
    : await parseUserEmails(u);

  return NextResponse.json({ ok: true, ingest, parse });
}
