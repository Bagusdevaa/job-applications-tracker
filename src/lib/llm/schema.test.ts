import { describe, expect, it } from "vitest";
import { parsedEmailSchema } from "./schema";

describe("parsedEmailSchema", () => {
  it("accepts a valid parsed email", () => {
    const result = parsedEmailSchema.safeParse({
      is_application: true,
      company: "Acme",
      role: "Engineer",
      status: "interview",
    });
    expect(result.success).toBe(true);
  });

  it("accepts nulls for company/role/status", () => {
    const result = parsedEmailSchema.safeParse({
      is_application: false,
      company: null,
      role: null,
      status: null,
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid status value", () => {
    const result = parsedEmailSchema.safeParse({
      is_application: true,
      company: "Acme",
      role: null,
      status: "pending",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a missing is_application field", () => {
    const result = parsedEmailSchema.safeParse({ company: "Acme", role: null, status: null });
    expect(result.success).toBe(false);
  });
});
