import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const { countLowAttendance, sectionSlices, shortGrade } = await import(
  "@/lib/learners/teacher-roster-summary"
);

describe("countLowAttendance", () => {
  it("counts a learner present on under 75% of recorded days", () => {
    expect(
      countLowAttendance([
        // 2 of 4 days: 50%, low.
        { learnerId: "a", status: "PRESENT", count: 2 },
        { learnerId: "a", status: "ABSENT", count: 2 },
        // 3 of 4 days: exactly 75%, not low.
        { learnerId: "b", status: "PRESENT", count: 3 },
        { learnerId: "b", status: "ABSENT", count: 1 },
      ]),
    ).toBe(1);
  });

  it("counts a late day as present and an excused day as not", () => {
    expect(
      countLowAttendance([
        { learnerId: "a", status: "LATE", count: 3 },
        { learnerId: "a", status: "ABSENT", count: 1 },
        { learnerId: "b", status: "PRESENT", count: 2 },
        { learnerId: "b", status: "EXCUSED", count: 2 },
      ]),
    ).toBe(1);
  });

  it("counts nobody when nothing was recorded", () => {
    expect(countLowAttendance([])).toBe(0);
  });
});

describe("sectionSlices", () => {
  it("labels slices by short grade and section, largest first", () => {
    expect(
      sectionSlices([
        { gradeType: "G2", sectionName: "Toy", count: 3 },
        { gradeType: "G1", sectionName: "Flores", count: 8 },
        { gradeType: "G1", sectionName: "Sampaguita", count: 8 },
        { gradeType: "KINDER", sectionName: null, count: 2 },
        { gradeType: "G3", sectionName: "Atis", count: 0 },
      ]),
    ).toEqual([
      { name: "G1-Flores", value: 8 },
      { name: "G1-Sampaguita", value: 8 },
      { name: "G2-Toy", value: 3 },
      { name: "K-No section", value: 2 },
    ]);
  });

  it("shortens grade labels the way the dashboard charts do", () => {
    expect(shortGrade("G1")).toBe("G1");
  });
});
