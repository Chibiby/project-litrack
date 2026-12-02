import { describe, it, expect } from "vitest";
import {
  averagePerSection,
  buildSchoolStats,
  toSectionStackRows,
  type SchoolStatsInput,
} from "@/lib/school-head/school-stats";

const input: SchoolStatsInput = {
  grades: [
    { id: "g3", type: "G3" },
    { id: "gk", type: "KINDER" },
    { id: "g1", type: "G1" },
    { id: "g2", type: "G2" },
  ],
  sections: [
    { id: "s3a", name: "Acacia", gradeLevelId: "g3", adviserId: "t1" },
    { id: "s3b", name: "Bamboo", gradeLevelId: "g3", adviserId: "t1" },
    { id: "s3c", name: "Cedar", gradeLevelId: "g3", adviserId: null },
    { id: "ska", name: "Rose", gradeLevelId: "gk", adviserId: "t2" },
    { id: "s1a", name: "Lily", gradeLevelId: "g1", adviserId: "t3" },
    { id: "orphan", name: "Gone", gradeLevelId: "archived-grade", adviserId: "t9" },
  ],
  learnersBySection: [
    { sectionId: "s3a", count: 20 },
    { sectionId: "s3b", count: 22 },
    { sectionId: "ska", count: 15 },
    { sectionId: null, count: 3 },
  ],
};

describe("buildSchoolStats", () => {
  const stats = buildSchoolStats(input);

  it("counts grade levels, learners, distinct advisers and sections of live grades", () => {
    expect(stats.gradeLevels).toBe(4);
    expect(stats.totalLearners).toBe(60);
    expect(stats.advisers).toBe(3);
    expect(stats.sections).toBe(5);
    expect(stats.averagePerSection).toBe(12);
  });

  it("orders grades K, G1, G2... and skips grades with no sections", () => {
    expect(stats.byGrade.map((g) => g.grade)).toEqual(["KINDER", "G1", "G3"]);
    expect(stats.byGrade.map((g) => g.label)).toEqual(["Kinder", "Grade 1", "Grade 3"]);
  });

  it("keeps each grade's sections in order, with zero for an empty one", () => {
    const g3 = stats.byGrade.find((g) => g.grade === "G3")!;
    expect(g3.sections).toEqual([
      { name: "Acacia", count: 20 },
      { name: "Bamboo", count: 22 },
      { name: "Cedar", count: 0 },
    ]);
    expect(g3.total).toBe(42);
  });

  it("handles a school with nothing in it", () => {
    const empty = buildSchoolStats({ grades: [], sections: [], learnersBySection: [] });
    expect(empty).toEqual({
      gradeLevels: 0,
      totalLearners: 0,
      advisers: 0,
      sections: 0,
      averagePerSection: null,
      byGrade: [],
    });
  });
});

describe("averagePerSection", () => {
  it("rounds to one decimal", () => {
    expect(averagePerSection(100, 3)).toBe(33.3);
    expect(averagePerSection(5, 3)).toBe(1.7);
  });

  it("is null with no sections", () => {
    expect(averagePerSection(10, 0)).toBeNull();
  });
});

describe("toSectionStackRows", () => {
  it("makes one series per section index, as many as the largest grade has", () => {
    const { rows, seriesCount } = toSectionStackRows(buildSchoolStats(input).byGrade);
    expect(seriesCount).toBe(2);
    expect(rows.map((r) => r.values)).toEqual([[15], [], [20, 22]]);
    expect(rows[2]!.sectionNames).toEqual(["Acacia", "Bamboo"]);
  });

  it("leaves out sections with no learners, so the shades run dark to light without a gap", () => {
    const { rows } = toSectionStackRows([
      {
        grade: "G1",
        label: "Grade 1",
        total: 13,
        sections: [
          { name: "A", count: 5 },
          { name: "C", count: 5 },
          { name: "Rosal", count: 0 },
          { name: "Sampaguita", count: 3 },
        ],
      },
    ]);
    expect(rows[0]!.sectionNames).toEqual(["A", "C", "Sampaguita"]);
    expect(rows[0]!.values).toEqual([5, 5, 3]);
  });

  it("puts the rounded top on the highest section with learners", () => {
    const { rows } = toSectionStackRows(buildSchoolStats(input).byGrade);
    expect(rows.map((r) => r.top)).toEqual([0, -1, 1]);
  });

  it("has no series when there are no grades", () => {
    expect(toSectionStackRows([])).toEqual({ rows: [], seriesCount: 0 });
  });
});
