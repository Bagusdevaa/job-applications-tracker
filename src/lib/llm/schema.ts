import { z } from "zod";

// Runtime list (Zod needs it); mirrors the applications.status CHECK in 0001.
export const APPLICATION_STATUSES = [
  "applied",
  "screening",
  "interview",
  "offer",
  "rejected",
  "ghosted",
  "withdrawn",
] as const;

export const parsedEmailSchema = z.object({
  is_application: z.boolean(),
  company: z.string().nullable(),
  role: z.string().nullable(),
  status: z.enum(APPLICATION_STATUSES).nullable(),
});

export type ParsedEmail = z.infer<typeof parsedEmailSchema>;
