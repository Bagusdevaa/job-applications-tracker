import { describe, expect, it } from "vitest";
import { isApplicationEmail } from "./pre-filter";

describe("isApplicationEmail", () => {
  it("accepts a known ATS sender domain", () => {
    expect(
      isApplicationEmail({ from: "no-reply@us.greenhouse.io", subject: "Hi" }),
    ).toBe(true);
  });

  it("accepts an application keyword in the subject (case-insensitive)", () => {
    expect(
      isApplicationEmail({ from: "team@acme.com", subject: "Your Interview is scheduled" }),
    ).toBe(true);
  });

  it("rejects unrelated mail", () => {
    expect(
      isApplicationEmail({ from: "newsletter@store.com", subject: "Weekend sale" }),
    ).toBe(false);
  });
});
