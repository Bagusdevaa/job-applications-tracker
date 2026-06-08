import "server-only";
import type { DashboardApplication } from "@/lib/dashboard/filter";
import { createClient } from "@/lib/supabase/server";

export interface DashboardEvent {
  application_id: string;
  event_type: string;
  status: string | null;
  occurred_at: string;
}

export interface DashboardSourceEmail {
  application_id: string | null;
  subject: string | null;
  received_at: string | null;
}

export interface DashboardData {
  applications: DashboardApplication[];
  events: DashboardEvent[];
  sourceEmails: DashboardSourceEmail[];
  lastSyncedAt: string | null;
  needsReconnect: boolean;
}

// Reads the signed-in user's data via the RLS server client. Returns null when
// there is no authenticated user (caller redirects to /login).
export async function getDashboardData(): Promise<DashboardData | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [appsRes, eventsRes, emailsRes, userRes] = await Promise.all([
    supabase
      .from("applications")
      .select("id, company_name, role_title, status, applied_at, updated_at"),
    supabase
      .from("application_events")
      .select("application_id, event_type, status, occurred_at")
      .order("occurred_at", { ascending: true }),
    supabase
      .from("emails")
      .select("application_id, subject, received_at")
      .not("application_id", "is", null),
    supabase.from("users").select("last_synced_at, google_token").eq("id", user.id).single(),
  ]);

  return {
    applications: (appsRes.data ?? []) as DashboardApplication[],
    events: (eventsRes.data ?? []) as DashboardEvent[],
    sourceEmails: (emailsRes.data ?? []) as DashboardSourceEmail[],
    lastSyncedAt: userRes.data?.last_synced_at ?? null,
    needsReconnect: !userRes.data?.google_token,
  };
}
