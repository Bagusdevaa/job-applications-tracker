import { describe, expect, it } from "vitest";
import { shortDate } from "./short-date";

describe("shortDate", () => {
  it("returns an em dash for null", () => {
    expect(shortDate(null)).toBe("—");
  });
  it("returns an em dash for an empty string", () => {
    expect(shortDate("")).toBe("—");
  });
  it("returns an em dash for an invalid date", () => {
    expect(shortDate("not-a-date")).toBe("—");
  });
  it("formats a valid ISO date", () => {
    const expected = new Date("2026-06-08T12:00:00Z").toLocaleDateString(
      undefined,
      { month: "short", day: "numeric", year: "numeric" },
    );
    expect(shortDate("2026-06-08T12:00:00Z")).toBe(expected);
  });
});
