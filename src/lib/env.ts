import { z } from "zod";
import { formatIssues } from "@/lib/env-format";

// Client-safe env. ONLY NEXT_PUBLIC_* vars live here so this module can be
// imported from anywhere (browser or server) without risking secret exposure.
// Server-only secrets live in env.server.ts, which is guarded by "server-only".
const clientSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

// NEXT_PUBLIC_* must be referenced statically so Next.js inlines them.
const parsed = clientSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});

if (!parsed.success) {
  throw new Error(
    `Invalid client environment variables:\n${formatIssues(parsed.error)}`,
  );
}

export const clientEnv = parsed.data;
