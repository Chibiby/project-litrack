import { describe, expect, it } from "vitest";
import { parseLocalDateKey } from "@/lib/date-keys";
import { shapeAttendanceTrend } from "@/lib/dashboard/attendance-trend";

// 2026-11-26 is a Thursday.
const today = parseLocalDateKey("2026-11-26");

describe("shapeAttendanceTrend", () => {
  const byDay = new Map<string, Record<string, number>>([
    ["2026-11-26", { PRESENT: 10, ABSENT: 2, EXCUSED: 1 }],
    ["2026-11-24", { PRESENT: 5 }],
    ["2026-11-21", { PRESENT: 99 }], // Saturday: never counted
    ["2026-11-02", { PRESENT: 3, ABSENT: 1 }],
    ["2026-10-01", { PRESENT: 7 }], // outside the month view
  ]);

  it("week: last 7 days, Monday to Thursday only", () => {
    const { week } = shapeAttendanceTrend(byDay, today, null);
    expect(week.map((p) => p.date)).toEqual(["11-23", "11-24", "11-25", "11-26"]);
    expect(week[3]).toEqual({ date: "11-26", present: 10, absent: 2, excused: 1 });
  });

  it("month: last 30 days, Monday to Thursday only", () => {
    const { month } = shapeAttendanceTrend(byDay, today, null);
    expect(month[0].date).toBe("10-28");
    expect(month.at(-1)?.date).toBe("11-26");
    expect(month.some((p) => p.date === "11-21")).toBe(false);
    expect(month.some((p) => p.date === "10-01")).toBe(false);
  });

  it("school year: one point per week from the start, labelled by Monday", () => {
    const { schoolYear } = shapeAttendanceTrend(byDay, today, "2026-09-30");
    // 2026-09-30 is a Wednesday; its week starts Monday 09-28.
    expect(schoolYear[0].date).toBe("09-28");
    expect(schoolYear.at(-1)?.date).toBe("11-23");
    const oct = schoolYear.find((p) => p.date === "09-28");
    expect(oct?.present).toBe(7);
    const lastWeek = schoolYear.at(-1);
    expect(lastWeek).toEqual({ date: "11-23", present: 15, absent: 2, excused: 1 });
  });

  it("school year: days before the start are left out of its first week", () => {
    const early = new Map<string, Record<string, number>>([["2026-09-28", { PRESENT: 50 }], ["2026-10-01", { PRESENT: 7 }]]);
    const { schoolYear } = shapeAttendanceTrend(early, today, "2026-09-30");
    expect(schoolYear[0].present).toBe(7);
  });

  it("school year: empty with no start, or a start after today", () => {
    expect(shapeAttendanceTrend(byDay, today, null).schoolYear).toEqual([]);
    expect(shapeAttendanceTrend(byDay, today, "2027-01-04").schoolYear).toEqual([]);
  });
});
