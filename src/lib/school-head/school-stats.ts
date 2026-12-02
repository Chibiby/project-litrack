import type { GradeLevelType } from "@prisma/client";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";

/** Chart order: Kinder, then Grade 1 to 12; a Floating grade, if it has sections, last. */
export const SCHOOL_GRADE_ORDER: readonly GradeLevelType[] = [
  "KINDER", "G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9", "G10", "G11", "G12", "FLOATING",
];

export type SchoolStatsInput = {
  /** Live grade levels of one school (`deletedAt: null`). */
  grades: { id: string; type: GradeLevelType }[];
  /** Live sections of that school, in display order. */
  sections: { id: string; name: string; gradeLevelId: string; adviserId: string | null }[];
  /** Live roster learners (not removed, not archived) counted per section; `null` is no section. */
  learnersBySection: { sectionId: string | null; count: number }[];
};

export type GradeSectionBar = {
  grade: GradeLevelType;
  /** Full label ("Grade 3"); the chart shortens it on the axis. */
  label: string;
  total: number;
  sections: { name: string; count: number }[];
};

export type SchoolStats = {
  gradeLevels: number;
  totalLearners: number;
  advisers: number;
  sections: number;
  /** Learners per section, one decimal; null when the school has no sections. */
  averagePerSection: number | null;
  byGrade: GradeSectionBar[];
};

export function averagePerSection(learners: number, sections: number): number | null {
  return sections > 0 ? Math.round((learners / sections) * 10) / 10 : null;
}

export function buildSchoolStats({ grades, sections, learnersBySection }: SchoolStatsInput): SchoolStats {
  const countBySection = new Map<string, number>();
  let totalLearners = 0;
  for (const row of learnersBySection) {
    totalLearners += row.count;
    if (row.sectionId) countBySection.set(row.sectionId, (countBySection.get(row.sectionId) ?? 0) + row.count);
  }

  const gradeById = new Map(grades.map((g) => [g.id, g]));
  const liveSections = sections.filter((s) => gradeById.has(s.gradeLevelId));
  const advisers = new Set(liveSections.flatMap((s) => (s.adviserId ? [s.adviserId] : [])));

  const byGrade = SCHOOL_GRADE_ORDER.flatMap((type): GradeSectionBar[] => {
    const grade = grades.find((g) => g.type === type);
    if (!grade) return [];
    const own = liveSections
      .filter((s) => s.gradeLevelId === grade.id)
      .map((s) => ({ name: s.name, count: countBySection.get(s.id) ?? 0 }));
    if (own.length === 0) return [];
    return [{
      grade: type,
      label: GRADE_LEVEL_LABELS[type] ?? type,
      total: own.reduce((sum, s) => sum + s.count, 0),
      sections: own,
    }];
  });

  return {
    gradeLevels: grades.length,
    totalLearners,
    advisers: advisers.size,
    sections: liveSections.length,
    averagePerSection: averagePerSection(totalLearners, liveSections.length),
    byGrade,
  };
}

/**
 * One chart row per grade. `values[i]` is the grade's i-th section, so series
 * i stacks the i-th section of every grade; `top` is the highest segment with
 * learners, the one that gets the rounded corners.
 */
export type SectionStackRow = {
  name: string;
  total: number;
  sectionNames: string[];
  values: number[];
  top: number;
};

export function toSectionStackRows(bars: GradeSectionBar[]): { rows: SectionStackRow[]; seriesCount: number } {
  const rows = bars.map((b) => {
    // Empty sections draw nothing; leaving them out keeps the shades in order
    // (dark at the base, lighter going up) with no skipped shade.
    const sections = b.sections.filter((s) => s.count > 0);
    const values = sections.map((s) => s.count);
    let top = -1;
    values.forEach((v, i) => {
      if (v > 0) top = i;
    });
    return { name: b.label, total: b.total, sectionNames: sections.map((s) => s.name), values, top };
  });
  return { rows, seriesCount: Math.max(0, ...rows.map((r) => r.values.length)) };
}
