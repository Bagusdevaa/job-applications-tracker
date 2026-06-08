import { Inbox, SearchX } from "lucide-react";

const COPY = {
  "no-data": {
    Icon: Inbox,
    title: "No applications yet",
    line: "Connect Gmail and we'll find them.",
  },
  filtered: {
    Icon: SearchX,
    title: "Nothing matches these filters",
    line: "Try clearing your search or status filter.",
  },
} as const;

export function EmptyState({ variant }: { variant: "no-data" | "filtered" }) {
  const { Icon, title, line } = COPY[variant];
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <Icon
        className="size-6 text-muted-foreground/70"
        aria-hidden="true"
      />
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground">{line}</p>
    </div>
  );
}
