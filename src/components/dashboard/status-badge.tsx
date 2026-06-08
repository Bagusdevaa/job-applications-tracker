import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { getStatusMeta } from "@/lib/dashboard/status-meta";

export function StatusBadge({ status }: { status: string }) {
  const { label, badgeClass } = getStatusMeta(status);
  return (
    <Badge variant="outline" className={cn("rounded-md text-xs", badgeClass)}>
      {label}
    </Badge>
  );
}
