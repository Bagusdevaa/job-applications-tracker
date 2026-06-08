import { describe, expect, it } from "vitest";
import { filterApplications, type DashboardApplication } from "./filter";

const apps: DashboardApplication[] = [
  { id: "1", company_name: "Acme", role_title: "Engineer", status: "applied", applied_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-02T00:00:00Z" },
  { id: "2", company_name: "Globex", role_title: null, status: "interview", applied_at: "2026-03-01T00:00:00Z", updated_at: "2026-03-02T00:00:00Z" },
  { id: "3", company_name: "Initech", role_title: "Designer", status: "applied", applied_at: null, updated_at: "2026-02-01T00:00:00Z" },
];

describe("filterApplications", () => {
  it("filters by status", () => {
    const out = filterApplications(apps, { status: "applied", query: "", sort: "applied_desc" });
    expect(out.map((a) => a.id)).toEqual(["1", "3"]);
  });
  it("searches company and role case-insensitively", () => {
    expect(filterApplications(apps, { status: "all", query: "eng", sort: "applied_desc" }).map((a) => a.id)).toEqual(["1"]);
    expect(filterApplications(apps, { status: "all", query: "GLOBEX", sort: "applied_desc" }).map((a) => a.id)).toEqual(["2"]);
  });
  it("sorts by applied date descending with nulls last", () => {
    expect(filterApplications(apps, { status: "all", query: "", sort: "applied_desc" }).map((a) => a.id)).toEqual(["2", "1", "3"]);
  });
});
