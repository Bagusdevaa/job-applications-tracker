import "server-only";
import { z } from "zod";
import { formatIssues } from "@/lib/env-format";

// Server-only env. The "server-only" import makes any client-side import a
// build error, so these secrets (and even their variable names) never reach
// the browser bundle. Validated eagerly at import time so the server fails
// fast on a missing/invalid secret.
const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_REDIRECT_URI: z.url(),
  LLM_API_KEY: z.string().min(1),
  LLM_BASE_URL: z.url(),
  LLM_MODEL: z.string().min(1),
  TOKEN_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, {
      message: "must decode to 32 bytes (openssl rand -base64 32)",
    }),
  CRON_SECRET: z.string().min(1),
});

const parsed = serverSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(
    `Invalid server environment variables:\n${formatIssues(parsed.error)}`,
  );
}

export const serverEnv = parsed.data;
