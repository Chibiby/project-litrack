import { describe, expect, it } from "vitest";
import { pivotByGrade, shortGradeLabel } from "@/lib/summary/shape/grade-columns";
import { summaryReportTable } from "@/lib/summary/export";
import type { FacetResult, SummaryGroup, SummarySection } from "@/lib/summary/types";

const cell = (count: number, base: number, mean: number | null) => ({
  count,
  base,
  pct: base ? Math.round((count / base) * 1000) / 10 : null,
  mean,
});

function group(gradeLabel: string, cells: SummaryGroup["cells"]): SummaryGroup {
  return {
    key: `overall|${gradeLabel}`,
    label: "All schools",
    gradeType: gradeLabel === "All grades" ? null : gradeLabel,
    gradeLabel,
    base: 0,
    cells,
  };
}

const section: SummarySection = {
  id: "subjects",
  title: "Average and learners scoring 80 or above, per subject",
  kind: "average",
  byGrade: true,
  baseLabel: "Count and %",
  buckets: [
    { id: "area:FILIPINO", label: "Filipino" },
    { id: "name:icf", label: "ICF" },
    { id: "name:empty", label: "Empty" },
  ],
  table: {
    groups: [
      group("Grade 2", { "area:FILIPINO": cell(3, 4, 82), "name:icf": cell(0, 0, null), "name:empty": cell(0, 0, null) }),
      group("Grade 7", { "area:FILIPINO": cell(1, 2, 79.5), "name:icf": cell(2, 2, 85), "name:empty": cell(0, 0, null) }),
      group("All grades", { "area:FILIPINO": cell(4, 6, 81.2), "name:icf": cell(2, 2, 85), "name:empty": cell(0, 0, null) }),
    ],
  },
} as SummarySection;

describe("pivotByGrade", () => {
  it("puts grade levels in columns and drops subjects with no grade", () => {
    const { grades, rows } = pivotByGrade(section);
    expect(grades).toEqual(["Grade 2", "Grade 7", "All grades"]);
    expect(rows.map((r) => r.bucket.label)).toEqual(["Filipino", "ICF"]);
    expect(rows[1]!.cells.map((c) => c?.base)).toEqual([0, 2, 2]);
  });

  it("shortens grade labels for print", () => {
    expect(shortGradeLabel("Grade 10")).toBe("G10");
    expect(shortGradeLabel("All grades")).toBe("All");
  });
});

describe("End of term export", () => {
  const result = {
    facetId: "end-of-term",
    level: "overall",
    title: "End of term",
    subtitle: "First Term",
    schoolCount: 2,
    sections: [section],
    lists: [],
    notes: [],
    gaps: [],
  } as unknown as FacetResult;

  it("prints two rows per subject under a merged Subject cell, grades as columns", () => {
    const table = summaryReportTable(result, { schoolName: "Division-wide" } as never);
    const block = table.blocks![0]!;
    expect(block.columns.map((c) => c.header)).toEqual(["Subject", "Figure", "G2", "G7", "All"]);
    expect(block.rows).toEqual([
      ["Filipino", "Average", 82, 79.5, 81.2],
      ["Filipino", "Learners scoring 80+ (%)", 75, 50, 66.7],
      ["ICF", "Average", "—", 85, 85],
      ["ICF", "Learners scoring 80+ (%)", "—", 100, 100],
    ]);
    expect(block.mergeRows).toEqual({ columns: [0], size: 2 });
  });
});
