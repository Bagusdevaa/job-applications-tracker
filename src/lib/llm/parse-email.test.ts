import { afterEach, describe, expect, it, vi } from "vitest";
import { parseEmail } from "./parse-email";

afterEach(() => vi.restoreAllMocks());

function completion(content: string) {
  return new Response(
    JSON.stringify({ choices: [{ message: { content } }] }),
    { status: 200 },
  );
}

describe("parseEmail", () => {
  it("returns the validated parsed object", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        completion(
          JSON.stringify({
            is_application: true,
            company: "Acme",
            role: "Engineer",
            status: "interview",
          }),
        ),
      ),
    );
    await expect(
      parseEmail({ from: "a@acme.com", subject: "Interview", body: "..." }),
    ).resolves.toEqual({
      is_application: true,
      company: "Acme",
      role: "Engineer",
      status: "interview",
    });
  });

  it("throws when the model content is not valid JSON", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => completion("not json")));
    await expect(
      parseEmail({ from: "a@acme.com", subject: "x", body: "y" }),
    ).rejects.toThrow();
  });

  it("throws on a non-OK HTTP status", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    await expect(
      parseEmail({ from: "a@acme.com", subject: "x", body: "y" }),
    ).rejects.toThrow(/500/);
  });
});
