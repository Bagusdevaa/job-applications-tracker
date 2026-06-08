import { APPLICATION_KEYWORDS, ATS_DOMAINS } from "@/lib/gmail/signals";

// Builds the Gmail `q` so irrelevant mail is never downloaded. The in-app
// pre-filter re-checks each fetched message.
export function buildGmailQuery({ afterEpoch }: { afterEpoch: number }): string {
  const fromClause = ATS_DOMAINS.map((d) => `from:${d}`).join(" OR ");
  const subjectClause = APPLICATION_KEYWORDS.map((k) => `subject:"${k}"`).join(" OR ");
  return `(${fromClause} OR ${subjectClause}) after:${afterEpoch}`;
}
