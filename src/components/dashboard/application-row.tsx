"use client";

import type { KeyboardEvent } from "react";

import { TableCell, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/dashboard/status-badge";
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

export function ApplicationRow({
  application,
  onSelect,
}: {
  application: DashboardApplication;
  onSelect: (app: DashboardApplication) => void;
}) {
  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(application);
    }
  }

  return (
    <TableRow
      role="button"
      tabIndex={0}
      onClick={() => onSelect(application)}
      onKeyDown={handleKeyDown}
      className="cursor-pointer outline-none focus-visible:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <TableCell className="max-w-[14rem] font-medium">
        <span className="block truncate" title={application.company_name}>
          {application.company_name}
        </span>
      </TableCell>
      <TableCell className="max-w-[16rem]">
        {application.role_title ? (
          <span className="block truncate" title={application.role_title}>
            {application.role_title}
          </span>
        ) : (
          <span className="text-muted-foreground">Role not specified</span>
        )}
      </TableCell>
      <TableCell>
        <StatusBadge status={application.status} />
      </TableCell>
      <TableCell className="text-right font-mono text-xs text-muted-foreground">
        {shortDate(application.applied_at)}
      </TableCell>
      <TableCell className="text-right font-mono text-xs text-muted-foreground">
        {relativeTime(application.updated_at)}
      </TableCell>
    </TableRow>
  );
}
