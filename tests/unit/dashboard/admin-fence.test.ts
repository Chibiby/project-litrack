import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const resolveScopeSchools = vi.fn();
vi.mock("@/lib/summary/scope-schools", () => ({
  resolveScopeSchools: (...args: unknown[]) => resolveScopeSchools(...args),
}));

import { dashboardFence } from "@/lib/dashboard/admin-fence";

beforeEach(() => {
  resolveScopeSchools.mockReset();
});

describe("dashboardFence", () => {
  it("counts every real school for the division, without listing them", async () => {
    const fence = await dashboardFence({ kind: "division" });
    expect(fence.schoolIds).toBeNull();
    expect(fence.schoolWhere).toEqual({ deletedAt: null, isDemo: false });
    expect(fence.sql.sql).toContain(`s."isDemo" = false`);
    expect(resolveScopeSchools).not.toHaveBeenCalled();
  });

  it("counts only the schools the district portal lists", async () => {
    resolveScopeSchools.mockResolvedValue([{ id: "a" }, { id: "b" }]);
    const fence = await dashboardFence({ kind: "districts", districts: ["Alabel 1"] });
    expect(resolveScopeSchools).toHaveBeenCalledWith({ kind: "districts", districts: ["Alabel 1"] }, false);
    expect([...(fence.schoolIds ?? [])]).toEqual(["a", "b"]);
    expect(fence.schoolWhere).toEqual({ deletedAt: null, id: { in: ["a", "b"] } });
    expect(fence.sql.values).toEqual(["a", "b"]);
  });

  it("matches nothing, never everything, when the districts hold no schools", async () => {
    resolveScopeSchools.mockResolvedValue([]);
    const fence = await dashboardFence({ kind: "districts", districts: [] });
    expect(fence.sql.sql).toContain("AND false");
    expect(fence.schoolWhere).toEqual({ deletedAt: null, id: { in: [] } });
  });

  it("never shares a cache key between scopes", async () => {
    resolveScopeSchools.mockResolvedValue([{ id: "a" }]);
    const division = await dashboardFence({ kind: "division" });
    const one = await dashboardFence({ kind: "districts", districts: ["Alabel 1"] });
    const two = await dashboardFence({ kind: "districts", districts: ["Glan 1"] });
    expect(new Set([division.key, one.key, two.key]).size).toBe(3);
  });
});
