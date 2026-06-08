import { describe, expect, it } from "vitest";
import { relativeTime } from "./relative-time";

const now = new Date("2026-06-08T12:00:00Z");

describe("relativeTime", () => {
  it("returns 'just now' for < 1 minute", () => {
    expect(relativeTime("2026-06-08T11:59:30Z", now)).toBe("just now");
  });
  it("formats minutes", () => {
    expect(relativeTime("2026-06-08T11:45:00Z", now)).toBe("15 minutes ago");
  });
  it("formats hours", () => {
    expect(relativeTime("2026-06-08T09:00:00Z", now)).toBe("3 hours ago");
  });
  it("formats days", () => {
    expect(relativeTime("2026-06-06T12:00:00Z", now)).toBe("2 days ago");
  });
  it("returns 'never' for null", () => {
    expect(relativeTime(null, now)).toBe("never");
  });
  it("uses singular units for 1", () => {
    expect(relativeTime("2026-06-08T11:00:00Z", now)).toBe("1 hour ago");
  });
});
