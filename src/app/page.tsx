import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-3xl font-bold">Job Tracker</h1>
      <p className="text-muted-foreground">
        Foundation is up. Auth and the dashboard land in later phases.
      </p>
      <Button>Get started</Button>
    </main>
  );
}
