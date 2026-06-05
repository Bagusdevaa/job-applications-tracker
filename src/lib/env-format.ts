import type { ZodError } from "zod";

// Shared, secret-free formatter used by both the client and server env modules.
export function formatIssues(error: ZodError): string {
  return error.issues
    .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
    .join("\n");
}
