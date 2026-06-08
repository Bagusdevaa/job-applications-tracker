import { AlertCircle, Eye, ShieldCheck, Sparkles } from "lucide-react";

import { SignInButton } from "@/components/auth/sign-in-button";

const ERROR_MESSAGES: Record<string, string> = {
  auth: "Sign-in failed. Please try again.",
  missing_gmail_consent:
    "We need Gmail read access to track your applications. Please approve it.",
};

const TRUST_POINTS = [
  {
    icon: Eye,
    label: "Read-only Gmail access",
    detail: "We only read application emails; never send, post, or delete.",
  },
  {
    icon: ShieldCheck,
    label: "Your data stays yours",
    detail: "Your Google token is stored encrypted.",
  },
  {
    icon: Sparkles,
    label: "No spam, no noise",
    detail: "We never act on your behalf.",
  },
] as const;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const message = error
    ? (ERROR_MESSAGES[error] ?? "Something went wrong.")
    : null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6">
      <div className="w-full max-w-md space-y-10">
        <header className="space-y-3 text-center">
          <h1 className="font-serif text-4xl font-semibold tracking-tight">
            Job Tracker
          </h1>
          <p className="text-pretty text-muted-foreground">
            Track every job application automatically — straight from your
            inbox.
          </p>
        </header>

        <ul className="space-y-5">
          {TRUST_POINTS.map(({ icon: Icon, label, detail }) => (
            <li key={label} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground/70"
              >
                <Icon className="size-4" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-medium leading-none">{label}</p>
                <p className="text-sm text-muted-foreground">{detail}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="space-y-4">
          {message ? (
            <p
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span>{message}</span>
            </p>
          ) : null}

          <SignInButton />

          <p className="text-center text-xs text-muted-foreground">
            Minimal scope (gmail.readonly). You can revoke access anytime in your
            Google Account.
          </p>
        </div>
      </div>
    </main>
  );
}
