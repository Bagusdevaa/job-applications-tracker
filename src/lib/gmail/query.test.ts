import { describe, expect, it } from "vitest";
import { buildGmailQuery } from "./query";

describe("buildGmailQuery", () => {
  it("includes the after: epoch bound", () => {
    expect(buildGmailQuery({ afterEpoch: 1700000000 })).toContain("after:1700000000");
  });

  it("includes ATS sender clauses and keyword subject clauses", () => {
    const q = buildGmailQuery({ afterEpoch: 1 });
    expect(q).toContain("from:greenhouse.io");
    expect(q).toContain('subject:"interview"');
  });
});
