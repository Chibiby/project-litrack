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

/**
 * One competency of a percent report: the share of the section's learners
 * who did NOT master it (owner 2026-12-12). 0 means everyone did.
 */
export type LlcItem = { competency: string; percent: number };

export type LlcReportView = {
  items: LlcItem[];
  submittedBy: string | null;
  /** ISO instant of the last save. */
  submittedAt: string;
};

/** The closing feedback on one subject's reports for one term. */
export type LlcFeedbackView = {
  hardest: string;
  practices: string;
  submittedBy: string | null;
  submittedAt: string;
};

/** Each feedback answer is 10 to 100 words. */
export const LLC_FEEDBACK_MIN_WORDS = 10;
export const LLC_FEEDBACK_MAX_WORDS = 100;

/** Words in a free-text answer: runs of non-space characters. */
export function countWords(text: string): number {
  const t = text.trim();
  return t === "" ? 0 : t.split(/\s+/).length;
}

/**
 * A stored `LlcReport.items` value as percent items, or null when the row is
 * not a percent report. Rows filed before 3.7.0 hold learner counts instead
 * (`correct` of `tested`); they are not read as filed, so the teacher fills
 * the section in again with percents.
 */
export function readLlcItems(raw: unknown): LlcItem[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const items: LlcItem[] = [];
  for (const r of raw) {
    const item = r as Partial<LlcItem> | null;
    if (
      !item ||
      typeof item.competency !== "string" ||
      typeof item.percent !== "number" ||
      !Number.isInteger(item.percent) ||
      item.percent < 0 ||
      item.percent > 100
    ) {
      return null;
    }
    items.push({ competency: item.competency, percent: item.percent });
  }
  return items;
}

/** Key of one report among a subject's sections and terms. */
export function llcKey(sectionId: string, term: string): string {
  return `${sectionId}:${term}`;
}

/** Key of one subject's feedback for one term. */
export function llcFeedbackKey(termSubjectId: string, term: string): string {
  return `${termSubjectId}:${term}`;
}
