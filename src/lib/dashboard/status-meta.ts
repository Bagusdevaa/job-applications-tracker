import { APPLICATION_STATUSES } from "@/lib/llm/schema";

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export interface StatusMeta {
  label: string;
  badgeClass: string;
}

const FALLBACK_CLASS = "bg-gray-50 text-gray-600 border-gray-200";

const STATUS_META: Record<ApplicationStatus, StatusMeta> = {
  applied: { label: "Applied", badgeClass: "bg-slate-100 text-slate-700 border-slate-200" },
  screening: { label: "Screening", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
  interview: { label: "Interview", badgeClass: "bg-amber-50 text-amber-800 border-amber-200" },
  offer: { label: "Offer", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "Rejected", badgeClass: "bg-orange-50 text-orange-800 border-orange-200" },
  ghosted: { label: "Ghosted", badgeClass: "bg-gray-50 text-gray-500 border-gray-200" },
  withdrawn: { label: "Withdrawn", badgeClass: "bg-gray-50 text-gray-400 border-gray-200" },
};

export const STATUS_ORDER = APPLICATION_STATUSES;

export function getStatusMeta(status: string): StatusMeta {
  return STATUS_META[status as ApplicationStatus] ?? { label: status, badgeClass: FALLBACK_CLASS };
}
