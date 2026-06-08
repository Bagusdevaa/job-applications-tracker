import { describe, expect, it } from "vitest";
import { findMatchingApplication } from "./matcher";

const apps = [
  { id: "app-1", company_name: "Acme Corp", role_title: "Software Engineer" },
  { id: "app-2", company_name: "Globex", role_title: null },
];

describe("findMatchingApplication", () => {
  it("matches the same company + role regardless of case/whitespace", () => {
    expect(
      findMatchingApplication({ company: "  acme   corp ", role: "SOFTWARE engineer" }, apps),
    ).toBe("app-1");
  });

  it("does not match a different role at the same company", () => {
    expect(
      findMatchingApplication({ company: "Acme Corp", role: "Product Manager" }, apps),
    ).toBeNull();
  });

  it("matches when both roles are absent", () => {
    expect(findMatchingApplication({ company: "globex", role: null }, apps)).toBe("app-2");
  });

  it("returns null when the company is unknown", () => {
    expect(findMatchingApplication({ company: "Initech", role: null }, apps)).toBeNull();
  });
});
