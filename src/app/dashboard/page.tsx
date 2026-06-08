import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { ReconnectBanner } from "@/components/dashboard/reconnect-banner";
import { SyncStatus } from "@/components/dashboard/sync-status";
import { getDashboardData } from "@/lib/dashboard/queries";

export default async function DashboardPage() {
  const data = await getDashboardData();
  if (!data) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
        <div className="flex items-center gap-3">
          <SyncStatus lastSyncedAt={data.lastSyncedAt} />
          <SignOutButton />
        </div>
      </header>

      {data.needsReconnect ? (
        <div className="mb-6">
          <ReconnectBanner />
        </div>
      ) : null}

      <DashboardClient
        applications={data.applications}
        events={data.events}
        sourceEmails={data.sourceEmails}
      />
    </main>
  );
}
