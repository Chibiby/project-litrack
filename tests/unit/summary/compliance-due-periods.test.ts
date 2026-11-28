import { describe, expect, it } from "vitest";
import { COMPLIANCE_ALLOWANCE_DAYS, dueMonth, dueWeek } from "@/lib/summary/shape/months";

/**
 * The 2-week allowance (owner rule 2026-11-28): a week's attendance and a
 * month's reading levels are checked only once two weeks have passed since the
 * week or month ended. Before that the school is still encoding them.
 */
describe("compliance allowance", () => {
  it("is two weeks", () => {
    expect(COMPLIANCE_ALLOWANCE_DAYS).toBe(14);
  });
});

describe("dueWeek", () => {
  it("checks the Mon–Fri week whose Friday is more than 14 days back", () => {
    // Saturday Nov 28: the week of Nov 23 ended yesterday and the week of Nov 16
    // ended 8 days ago; both are still inside the allowance.
    expect(dueWeek("2026-11-28")).toEqual({ monday: "2026-11-09", friday: "2026-11-13" });
  });

  it("moves to the next week the day after its allowance runs out", () => {
    // Friday Nov 20 + 14 days = Friday Dec 4, the last day to encode it.
    expect(dueWeek("2026-12-04")).toEqual({ monday: "2026-11-09", friday: "2026-11-13" });
    expect(dueWeek("2026-12-05")).toEqual({ monday: "2026-11-16", friday: "2026-11-20" });
  });
});

describe("dueMonth", () => {
  it("checks the month that ended more than 14 days back", () => {
    expect(dueMonth("2026-11-28")).toBe("2026-10");
  });

  it("keeps the month before until the 14th, then moves on", () => {
    // October 31 + 14 days = November 14, the last day to encode October.
    expect(dueMonth("2026-11-14")).toBe("2026-09");
    expect(dueMonth("2026-11-15")).toBe("2026-10");
  });

  it("never checks the current month", () => {
    expect(dueMonth("2026-12-01")).toBe("2026-10");
    expect(dueMonth("2026-12-31")).toBe("2026-11");
  });

  it("crosses the year", () => {
    expect(dueMonth("2027-01-10")).toBe("2026-11");
    expect(dueMonth("2027-01-15")).toBe("2026-12");
  });
});
