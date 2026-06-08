"use client";

import type { KeyboardEvent } from "react";

import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ApplicationRow } from "@/components/dashboard/application-row";
import type { DashboardApplication } from "@/lib/dashboard/filter";
import { relativeTime } from "@/lib/format/relative-time";

function shortDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ApplicationsTable({
  applications,
  onSelect,
}: {
  applications: DashboardApplication[];
  onSelect: (app: DashboardApplication) => void;
}) {
  function cardKeyDown(
    e: KeyboardEvent<HTMLDivElement>,
    app: DashboardApplication,
  ) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(app);
    }
  }

  return (
    <>
      {/* Table layout (sm and up) */}
      <Table className="hidden sm:table">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Company</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Applied</TableHead>
            <TableHead className="text-right">Last update</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {applications.map((app) => (
            <ApplicationRow key={app.id} application={app} onSelect={onSelect} />
          ))}
        </TableBody>
      </Table>

      {/* Stacked cards (below sm) */}
      <ul className="flex flex-col gap-3 sm:hidden">
        {applications.map((app) => (
          <li key={app.id}>
            <Card
              size="sm"
              role="button"
              tabIndex={0}
              onClick={() => onSelect(app)}
              onKeyDown={(e) => cardKeyDown(e, app)}
              className="cursor-pointer gap-2 px-4 outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className="min-w-0 flex-1 truncate font-medium"
                  title={app.company_name}
                >
                  {app.company_name}
                </span>
                <StatusBadge status={app.status} />
              </div>
              {app.role_title ? (
                <span
                  className="block truncate text-sm text-muted-foreground"
                  title={app.role_title}
                >
                  {app.role_title}
                </span>
              ) : (
                <span className="text-sm text-muted-foreground">
                  Role not specified
                </span>
              )}
              <div className="flex items-center justify-between gap-3 font-mono text-xs text-muted-foreground">
                <span>Applied {shortDate(app.applied_at)}</span>
                <span>{relativeTime(app.updated_at)}</span>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}
