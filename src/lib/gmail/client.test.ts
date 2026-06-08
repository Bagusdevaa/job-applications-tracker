import { afterEach, describe, expect, it, vi } from "vitest";
import { getMessageMetadata, listMessageIds } from "./client";

afterEach(() => vi.restoreAllMocks());

describe("listMessageIds", () => {
  it("collects ids across pages", async () => {
    const pages = [
      { messages: [{ id: "a" }, { id: "b" }], nextPageToken: "p2" },
      { messages: [{ id: "c" }] },
    ];
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(pages[call++]), { status: 200 })),
    );
    await expect(listMessageIds("token", "q")).resolves.toEqual(["a", "b", "c"]);
  });

  it("returns an empty array when there are no messages", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    await expect(listMessageIds("token", "q")).resolves.toEqual([]);
  });
});

describe("getMessageMetadata", () => {
  it("parses From/Subject headers and internalDate", async () => {
    const body = {
      id: "x",
      internalDate: "1700000000000",
      payload: {
        headers: [
          { name: "From", value: "jobs@greenhouse.io" },
          { name: "Subject", value: "Your application" },
        ],
      },
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
    await expect(getMessageMetadata("token", "x")).resolves.toEqual({
      gmailMessageId: "x",
      from: "jobs@greenhouse.io",
      subject: "Your application",
      receivedAt: new Date(1700000000000).toISOString(),
    });
  });

  it("returns null receivedAt when internalDate is absent", async () => {
    const body = { id: "y", payload: { headers: [] } };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })));
    await expect(getMessageMetadata("token", "y")).resolves.toEqual({
      gmailMessageId: "y",
      from: "",
      subject: "",
      receivedAt: null,
    });
  });
});
