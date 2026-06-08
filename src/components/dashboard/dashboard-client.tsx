"use client";

import { useMemo, useState } from "react";
import { ApplicationDrawer } from "@/components/dashboard/application-drawer";
import { ApplicationsTable } from "@/components/dashboard/applications-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { SummaryStrip } from "@/components/dashboard/summary-strip";
import { Toolbar } from "@/components/dashboard/toolbar";
import {
  filterApplications,
  type DashboardApplication,
  type FilterOptions,
} from "@/lib/dashboard/filter";
import type { DashboardEvent, DashboardSourceEmail } from "@/lib/dashboard/queries";

export function DashboardClient({
  applications,
  events,
  sourceEmails,
}: {
  applications: DashboardApplication[];
  events: DashboardEvent[];
  sourceEmails: DashboardSourceEmail[];
}) {
  const [filters, setFilters] = useState<FilterOptions>({
    status: "all",
    query: "",
    sort: "applied_desc",
  });
  const [selected, setSelected] = useState<DashboardApplication | null>(null);
  const [open, setOpen] = useState(false);

  const visible = useMemo(
    () => filterApplications(applications, filters),
    [applications, filters],
  );
  const selectedEvents = useMemo(
    () => (selected ? events.filter((e) => e.application_id === selected.id) : []),
    [events, selected],
  );
  const selectedEmails = useMemo(
    () =>
      selected ? sourceEmails.filter((e) => e.application_id === selected.id) : [],
    [sourceEmails, selected],
  );

  const handleSelect = (app: DashboardApplication) => {
    setSelected(app);
    setOpen(true);
  };

  if (applications.length === 0) {
    return (
      <div className="space-y-6">
        <SummaryStrip applications={applications} />
        <EmptyState variant="no-data" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SummaryStrip applications={applications} />
      <Toolbar value={filters} onChange={setFilters} />
      {visible.length === 0 ? (
        <EmptyState variant="filtered" />
      ) : (
        <ApplicationsTable applications={visible} onSelect={handleSelect} />
      )}
      <ApplicationDrawer
        application={selected}
        events={selectedEvents}
        sourceEmails={selectedEmails}
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  );
}
