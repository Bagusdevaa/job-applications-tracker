import { cn } from "@/lib/utils";
import {
  STATUS_ORDER,
  getStatusMeta,
} from "@/lib/dashboard/status-meta";
import type { DashboardApplication } from "@/lib/dashboard/filter";

export function SummaryStrip({
  applications,
}: {
  applications: DashboardApplication[];
}) {
  const counts = new Map<string, number>();
  for (const app of applications) {
    counts.set(app.status, (counts.get(app.status) ?? 0) + 1);
  }

  return (
    <ul className="flex flex-wrap gap-x-8 gap-y-4">
      {STATUS_ORDER.map((status) => {
        const count = counts.get(status) ?? 0;
        const { label } = getStatusMeta(status);
        return (
          <li
            key={status}
            className={cn(
              "flex flex-col gap-0.5 transition-opacity",
              count === 0 && "opacity-50",
            )}
          >
            <span className="font-mono text-2xl leading-none tabular-nums">
              {count}
            </span>
            <span className="text-xs text-muted-foreground">{label}</span>
          </li>
        );
      })}
    </ul>
  );
}
