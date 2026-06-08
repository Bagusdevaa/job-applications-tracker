"use client";

import type { FilterOptions } from "@/lib/dashboard/filter";
import { STATUS_ORDER, getStatusMeta } from "@/lib/dashboard/status-meta";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";

const SORT_OPTIONS: { value: FilterOptions["sort"]; label: string }[] = [
  { value: "applied_desc", label: "Newest" },
  { value: "applied_asc", label: "Oldest" },
  { value: "updated_desc", label: "Recently updated" },
];

const SORT_LABELS: Record<FilterOptions["sort"], string> = Object.fromEntries(
  SORT_OPTIONS.map((o) => [o.value, o.label]),
) as Record<FilterOptions["sort"], string>;

export function Toolbar({
  value,
  onChange,
}: {
  value: FilterOptions;
  onChange: (next: FilterOptions) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select
        value={value.status}
        onValueChange={(next) =>
          onChange({ ...value, status: (next as string) ?? "all" })
        }
      >
        <SelectTrigger className="min-w-40" aria-label="Filter by status">
          <SelectValue>
            {(status: string) =>
              status === "all" ? "All statuses" : getStatusMeta(status).label
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {STATUS_ORDER.map((s) => (
            <SelectItem key={s} value={s}>
              {getStatusMeta(s).label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        type="search"
        placeholder="Search company or role"
        aria-label="Search company or role"
        value={value.query}
        onChange={(e) => onChange({ ...value, query: e.target.value })}
        className="w-full sm:w-64"
      />

      <Select
        value={value.sort}
        onValueChange={(next) =>
          onChange({
            ...value,
            sort: (next as FilterOptions["sort"]) ?? "applied_desc",
          })
        }
      >
        <SelectTrigger className="min-w-44" aria-label="Sort applications">
          <SelectValue>
            {(sort: FilterOptions["sort"]) => SORT_LABELS[sort]}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {SORT_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
