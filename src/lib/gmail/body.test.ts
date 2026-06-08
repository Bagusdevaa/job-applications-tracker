import { afterEach, describe, expect, it, vi } from "vitest";
import { getMessageBody } from "./client";

afterEach(() => vi.restoreAllMocks());

describe("getMessageBody", () => {
  it("extracts and decodes the text/plain part of a multipart message", async () => {
    const plain = Buffer.from("Hello body", "utf8").toString("base64url");
    const body = {
      payload: {
        mimeType: "multipart/alternative",
        parts: [
          { mimeType: "text/html", body: { data: Buffer.from("<p>x</p>").toString("base64url") } },
          { mimeType: "text/plain", body: { data: plain } },
        ],
      },
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
    await expect(getMessageBody("token", "id")).resolves.toBe("Hello body");
  });

  it("handles a single-part text/plain message", async () => {
    const plain = Buffer.from("Single part", "utf8").toString("base64url");
    const body = { payload: { mimeType: "text/plain", body: { data: plain } } };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
    await expect(getMessageBody("token", "id")).resolves.toBe("Single part");
  });
});
