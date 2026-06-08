import "server-only";
import { serverEnv } from "@/lib/env.server";
import { APPLICATION_STATUSES, parsedEmailSchema, type ParsedEmail } from "@/lib/llm/schema";

const MAX_BODY_CHARS = 4000;

const SYSTEM_PROMPT = `You classify and extract data from an email that may relate to the recipient's own job application.
Return JSON ONLY with exactly this shape:
{"is_application": boolean, "company": string|null, "role": string|null, "status": ${APPLICATION_STATUSES.join("|")} | null}
Rules:
- company is the HIRING company, never the ATS vendor (e.g. Greenhouse, Lever, Workday).
- role is the job title if present, else null.
- status is the current application stage, else null.
- If the email is not about the recipient's own job application, set is_application=false and the rest null.`;

export interface ParseEmailInput {
  from: string;
  subject: string;
  body: string;
}

export async function parseEmail(input: ParseEmailInput): Promise<ParsedEmail> {
  const userContent = `From: ${input.from}\nSubject: ${input.subject}\n\n${input.body.slice(0, MAX_BODY_CHARS)}`;

  const res = await fetch(`${serverEnv.LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${serverEnv.LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: serverEnv.LLM_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`LLM request failed (${res.status})`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("LLM returned no content");
  }

  return parsedEmailSchema.parse(JSON.parse(content));
}
