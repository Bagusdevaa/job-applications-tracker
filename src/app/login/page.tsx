import { SignInButton } from "@/components/auth/sign-in-button";

const ERROR_MESSAGES: Record<string, string> = {
  auth: "Sign-in failed. Please try again.",
  missing_gmail_consent:
    "We need Gmail read access to track your applications. Please approve it.",
};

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
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-3xl font-bold">Job Tracker</h1>
      <p className="text-muted-foreground">
        Sign in to track your job applications from Gmail.
      </p>
      {message ? <p className="text-sm text-red-600">{message}</p> : null}
      <SignInButton />
    </main>
  );
}
