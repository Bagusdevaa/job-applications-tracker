export interface ParsedKey {
  company: string;
  role: string | null;
}

export interface MatchableApplication {
  id: string;
  company_name: string;
  role_title: string | null;
}

function normalize(value: string | null): string {
  return (value ?? "").toLowerCase().trim().replace(/\s+/g, " ");
}

// Matches an email's parsed company/role against existing applications. Null
// and empty roles normalize identically, so a missing role still matches.
export function findMatchingApplication(
  parsed: ParsedKey,
  apps: MatchableApplication[],
): string | null {
  const company = normalize(parsed.company);
  const role = normalize(parsed.role);
  const match = apps.find(
    (a) => normalize(a.company_name) === company && normalize(a.role_title) === role,
  );
  return match?.id ?? null;
}
