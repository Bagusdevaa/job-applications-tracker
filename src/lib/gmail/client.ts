import "server-only";

const GMAIL_BASE = "https://gmail.googleapis.com/gmail/v1/users/me";

export interface EmailMetadata {
  gmailMessageId: string;
  from: string;
  subject: string;
  receivedAt: string | null; // ISO 8601, or null if Gmail omits internalDate
}

export async function listMessageIds(
  accessToken: string,
  query: string,
  cap = 200,
): Promise<string[]> {
  const ids: string[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(`${GMAIL_BASE}/messages`);
    url.searchParams.set("q", query);
    url.searchParams.set("maxResults", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      throw new Error(`Gmail list failed (${res.status})`);
    }

    const data = (await res.json()) as {
      messages?: { id: string }[];
      nextPageToken?: string;
    };
    for (const m of data.messages ?? []) {
      ids.push(m.id);
      if (ids.length >= cap) return ids;
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return ids;
}

export async function getMessageMetadata(
  accessToken: string,
  id: string,
): Promise<EmailMetadata> {
  const url = new URL(`${GMAIL_BASE}/messages/${id}`);
  url.searchParams.set("format", "metadata");
  url.searchParams.append("metadataHeaders", "From");
  url.searchParams.append("metadataHeaders", "Subject");

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Gmail get failed (${res.status})`);
  }

  const data = (await res.json()) as {
    id: string;
    internalDate?: string;
    payload?: { headers?: { name: string; value: string }[] };
  };

  const headers = data.payload?.headers ?? [];
  const header = (name: string) =>
    headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";

  return {
    gmailMessageId: data.id,
    from: header("From"),
    subject: header("Subject"),
    // Avoid a misleading 1970 timestamp when internalDate is absent.
    receivedAt: data.internalDate
      ? new Date(Number(data.internalDate)).toISOString()
      : null,
  };
}
