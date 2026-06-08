import { cn } from "@/lib/utils";
import { getStatusMeta } from "@/lib/dashboard/status-meta";
import type {
  DashboardEvent,
  DashboardSourceEmail,
} from "@/lib/dashboard/queries";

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

export function Timeline({
  events,
  sourceEmails,
}: {
  events: DashboardEvent[];
  sourceEmails: DashboardSourceEmail[];
}) {
  return (
    <div className="flex flex-col gap-6">
      {events.length > 0 && (
        <ol className="flex flex-col">
          {events.map((event, i) => {
            const isLast = i === events.length - 1;
            const label = event.status
              ? getStatusMeta(event.status).label
              : "Email received";
            return (
              <li key={`${event.event_type}-${event.occurred_at}-${i}`} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    aria-hidden
                    className="mt-1.5 size-2 shrink-0 rounded-full bg-foreground/60 ring-4 ring-background"
                  />
                  {!isLast && (
                    <span
                      aria-hidden
                      className="w-px flex-1 bg-border"
                    />
                  )}
                </div>
                <div
                  className={cn(
                    "flex min-w-0 flex-1 items-baseline justify-between gap-3",
                    !isLast && "pb-5",
                  )}
                >
                  <span className="text-sm font-medium text-foreground">
                    {label}
                  </span>
                  <time
                    dateTime={event.occurred_at}
                    className="font-mono text-xs whitespace-nowrap text-muted-foreground"
                  >
                    {shortDate(event.occurred_at)}
                  </time>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {sourceEmails.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Source emails
          </h3>
          <ul className="flex flex-col gap-1.5">
            {sourceEmails.map((email, i) => (
              <li
                key={`${email.subject ?? "email"}-${email.received_at ?? i}-${i}`}
                className="flex items-baseline justify-between gap-3"
              >
                <span
                  className="min-w-0 flex-1 truncate text-sm text-foreground"
                  title={email.subject ?? undefined}
                >
                  {email.subject ?? "(no subject)"}
                </span>
                <time
                  dateTime={email.received_at ?? undefined}
                  className="font-mono text-xs whitespace-nowrap text-muted-foreground"
                >
                  {shortDate(email.received_at)}
                </time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
