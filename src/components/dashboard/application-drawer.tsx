"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Timeline } from "@/components/dashboard/timeline";
import type { DashboardApplication } from "@/lib/dashboard/filter";
import type {
  DashboardEvent,
  DashboardSourceEmail,
} from "@/lib/dashboard/queries";

export function ApplicationDrawer({
  application,
  events,
  sourceEmails,
  open,
  onOpenChange,
}: {
  application: DashboardApplication | null;
  events: DashboardEvent[];
  sourceEmails: DashboardSourceEmail[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={(next) => onOpenChange(next)}>
      <SheetContent
        side="right"
        className="w-full gap-0 overflow-y-auto sm:max-w-md"
      >
        {application && (
          <>
            <SheetHeader className="gap-2 border-b">
              <SheetTitle className="truncate" title={application.company_name}>
                {application.company_name}
              </SheetTitle>
              {application.role_title ? (
                <SheetDescription
                  className="truncate"
                  title={application.role_title}
                >
                  {application.role_title}
                </SheetDescription>
              ) : (
                <SheetDescription>Role not specified</SheetDescription>
              )}
              <div className="pt-1">
                <StatusBadge status={application.status} />
              </div>
            </SheetHeader>
            <div className="p-4">
              <Timeline events={events} sourceEmails={sourceEmails} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
