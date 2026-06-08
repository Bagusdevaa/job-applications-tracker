import { afterEach, describe, expect, it, vi } from "vitest";
import { encryptToken } from "@/lib/crypto/token-cipher";
import { getAccessToken, InvalidGrantError } from "./auth";

// Same key the vitest env injects, so getAccessToken can decrypt this.
const key = Buffer.alloc(32).toString("base64");
const encrypted = encryptToken("1//dummy-refresh-token", key);

afterEach(() => vi.restoreAllMocks());

describe("getAccessToken", () => {
  it("returns the access token on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ access_token: "ya29.test" }), { status: 200 }),
      ),
    );
    await expect(getAccessToken(encrypted)).resolves.toBe("ya29.test");
  });

  it("throws InvalidGrantError on invalid_grant", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 }),
      ),
    );
    await expect(getAccessToken(encrypted)).rejects.toBeInstanceOf(InvalidGrantError);
  });

  it("throws a generic error on other failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 500 })),
    );
    await expect(getAccessToken(encrypted)).rejects.toThrow(/500/);
  });
});
