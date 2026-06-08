"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { relativeTime } from "@/lib/format/relative-time";

export function SyncStatus({ lastSyncedAt }: { lastSyncedAt: string | null }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function handleSync() {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      if (!res.ok) {
        setError(true);
        return;
      }
      router.refresh();
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground">
      <span>
        Last synced{" "}
        <span className="font-mono">{relativeTime(lastSyncedAt)}</span>
      </span>
      {error && (
        <span role="alert" className="text-destructive">
          Sync failed
        </span>
      )}
      <Button
        variant="outline"
        size="sm"
        onClick={handleSync}
        disabled={loading}
      >
        {loading ? "Syncing…" : "Sync now"}
      </Button>
    </div>
  );
}
