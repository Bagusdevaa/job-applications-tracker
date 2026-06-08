import { APPLICATION_KEYWORDS, ATS_DOMAINS } from "@/lib/gmail/signals";

export interface EmailHeader {
  from: string;
  subject: string;
}

// Cheap, pure check applied before any LLM call. True if the sender domain is a
// known ATS or an application keyword appears in the subject/sender.
export function isApplicationEmail({ from, subject }: EmailHeader): boolean {
  const fromLc = from.toLowerCase();
  const subjectLc = subject.toLowerCase();

  if (ATS_DOMAINS.some((domain) => fromLc.includes(domain))) {
    return true;
  }

  return APPLICATION_KEYWORDS.some(
    (kw) => subjectLc.includes(kw) || fromLc.includes(kw),
  );
}
