import type { ApplicationStatus } from "@/lib/dashboard/status-meta";

export interface DashboardApplication {
  id: string;
  company_name: string;
  role_title: string | null;
  status: ApplicationStatus | string;
  applied_at: string | null;
  updated_at: string;
}

export interface FilterOptions {
  status: ApplicationStatus | "all" | string;
  query: string;
  sort: "applied_desc" | "applied_asc" | "updated_desc";
}

export function filterApplications(
  apps: DashboardApplication[],
  opts: FilterOptions,
): DashboardApplication[] {
  const q = opts.query.trim().toLowerCase();
  const filtered = apps.filter((a) => {
    if (opts.status !== "all" && a.status !== opts.status) return false;
    if (!q) return true;
    return (
      a.company_name.toLowerCase().includes(q) ||
      (a.role_title ?? "").toLowerCase().includes(q)
    );
  });

  const time = (v: string | null) => (v ? new Date(v).getTime() : null);
  return filtered.sort((a, b) => {
    if (opts.sort === "updated_desc") {
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    }
    const av = time(a.applied_at);
    const bv = time(b.applied_at);
    if (av === null && bv === null) return 0;
    if (av === null) return 1; // nulls last
    if (bv === null) return -1;
    return opts.sort === "applied_asc" ? av - bv : bv - av;
  });
}
