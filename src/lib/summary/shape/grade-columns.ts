import type { SummaryBucket, SummaryCell, SummarySection } from "@/lib/summary/types";

export type GradeColumnRow = {
  /** The row's scope label: "All schools", a district, or a school. */
  scope: string;
  bucket: SummaryBucket;
  /** Parallel to `grades`; undefined where the scope has no row for that grade. */
  cells: (SummaryCell | undefined)[];
};

/**
 * A by-grade section turned on its side (owner 2026-12-16, End of term): one
 * column per grade label in the order the rollup emits them (each grade, then
 * "All grades"), one row per scope and bucket. A row with no figure in any
 * grade (`base` 0 everywhere) is left out.
 */
export function pivotByGrade(section: SummarySection): { grades: string[]; rows: GradeColumnRow[] } {
  const grades: string[] = [];
  const scopes: string[] = [];
  for (const g of section.table.groups) {
    const grade = g.gradeLabel ?? "";
    if (!grades.includes(grade)) grades.push(grade);
    if (!scopes.includes(g.label)) scopes.push(g.label);
  }
  const groupAt = new Map(section.table.groups.map((g) => [`${g.label}|${g.gradeLabel ?? ""}`, g]));
  const rows: GradeColumnRow[] = [];
  for (const scope of scopes) {
    for (const bucket of section.buckets) {
      const cells = grades.map((grade) => groupAt.get(`${scope}|${grade}`)?.cells[bucket.id]);
      if (cells.every((c) => !c || c.base === 0)) continue;
      rows.push({ scope, bucket, cells });
    }
  }
  return { grades, rows };
}

/** "Grade 10" -> "G10", "All grades" -> "All". */
export function shortGradeLabel(gradeLabel: string): string {
  if (gradeLabel === "All grades") return "All";
  const m = /^Grade (\d+)$/.exec(gradeLabel);
  return m ? `G${m[1]}` : gradeLabel;
}
