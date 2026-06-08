import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES } from "@/lib/llm/schema";
import { getStatusMeta, STATUS_ORDER } from "./status-meta";

describe("getStatusMeta", () => {
  it("maps every known status to a non-empty label and badge class", () => {
    for (const status of APPLICATION_STATUSES) {
      const meta = getStatusMeta(status);
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.badgeClass.length).toBeGreaterThan(0);
    }
  });

  it("falls back to the raw value for an unknown status", () => {
    const meta = getStatusMeta("mystery");
    expect(meta.label).toBe("mystery");
    expect(meta.badgeClass.length).toBeGreaterThan(0);
  });

  it("exposes all statuses in display order", () => {
    expect(STATUS_ORDER).toEqual(APPLICATION_STATUSES);
  });
});
