import { isKinderGradeType } from "@/lib/terms/kinder-competencies";

/**
 * Subject assignment and the Least Learned Competencies (LLC) report.
 *
 * Only English and Filipino are open for assignment (owner 2026-12-10); every
 * other subject, and all of Kindergarten, is listed but locked. Matched by
 * name because subject rows are per school and School Heads can rename them.
 */
const ASSIGNABLE_SUBJECTS: ReadonlySet<string> = new Set(["english", "filipino"]);

export function isAssignableSubject(gradeType: string, name: string): boolean {
  return !isKinderGradeType(gradeType) && ASSIGNABLE_SUBJECTS.has(name.trim().toLowerCase());
}

export const MAX_LLC_ITEMS = 10;
export const MAX_LLC_TESTED = 200;

/** One least learned competency. `correct` is out of the report's `tested`. */
export type LlcItem = { competency: string; correct: number; plan: string };

export type LlcReportView = {
  tested: number;
  items: LlcItem[];
  submittedBy: string | null;
  /** ISO instant of the last save. */
  submittedAt: string;
};

/** Whole-number share of the class that mastered a competency. */
export function masteryPercent(correct: number, tested: number): number {
  return tested > 0 ? Math.round((correct / tested) * 100) : 0;
}

/** A stored `LlcReport.items` value as items, dropping anything malformed. */
export function readLlcItems(raw: unknown): LlcItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r): LlcItem[] => {
    const item = r as Partial<LlcItem> | null;
    return item &&
      typeof item.competency === "string" &&
      typeof item.correct === "number" &&
      typeof item.plan === "string"
      ? [{ competency: item.competency, correct: item.correct, plan: item.plan }]
      : [];
  });
}

/** Key of one report among a subject's sections and terms. */
export function llcKey(sectionId: string, term: string): string {
  return `${sectionId}:${term}`;
}
