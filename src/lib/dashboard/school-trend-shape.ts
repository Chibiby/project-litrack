import { addDays, formatLocalDateKey, parseLocalDateKey } from "@/lib/date-keys";
import { learnersPerTutor, trendChip, type GrowthChip } from "@/lib/dashboard/admin-bento-shape";

/**
 * The School Head dashboard's "since last week" chips (owner 2026-12-03).
 * The figures are stored once a day per school (`SchoolDailySnapshot`, written
 * when the dashboard renders); this file decides what they mean, so tests pin it.
 */
export type SchoolTrendCounts = {
  enrolledLearners: number;
  aralLearners: number;
  aralTutors: number;
  /** ARAL learners held by a counted tutor: learners per tutor is this over `aralTutors`. */
  assignedAralLearners: number;
  compliantTeachers: number;
  activeTeachers: number;
  tutorsBehind: number;
  discrepancies: number;
};

export type SchoolTrendKey =
  | Exclude<keyof SchoolTrendCounts, "assignedAralLearners">
  | "learnersPerTutor";

/**
 * Which way is good, and whether the chip is a percentage. Learner and tutor
 * totals read as percentages, like the division dashboard; teacher counts are
 * small, so a count reads better ("+2", not "+100%"). Learners per tutor is
 * neutral: neither direction is plainly good.
 */
const RULES: Record<SchoolTrendKey, { higherIsGood: boolean | null; percent: boolean }> = {
  enrolledLearners: { higherIsGood: true, percent: true },
  aralLearners: { higherIsGood: true, percent: true },
  aralTutors: { higherIsGood: true, percent: true },
  learnersPerTutor: { higherIsGood: null, percent: true },
  compliantTeachers: { higherIsGood: true, percent: false },
  activeTeachers: { higherIsGood: true, percent: false },
  tutorsBehind: { higherIsGood: false, percent: false },
  discrepancies: { higherIsGood: false, percent: false },
};

/** Days back the chips compare against. */
export const SCHOOL_TREND_DAYS = 7;
/**
 * A school\'s rows exist only for days its dashboard was opened, so the
 * baseline is the latest row 7–13 days old: still "last week", never older.
 */
export const SCHOOL_TREND_SLACK_DAYS = 6;
/** Rows older than this are pruned when the school writes today\'s. */
export const SCHOOL_TREND_KEEP_DAYS = 30;

/** The oldest and newest date keys a baseline may come from. */
export function schoolTrendWindow(todayKey: string): { from: string; to: string } {
  const today = parseLocalDateKey(todayKey);
  return {
    from: formatLocalDateKey(addDays(today, -(SCHOOL_TREND_DAYS + SCHOOL_TREND_SLACK_DAYS))),
    to: formatLocalDateKey(addDays(today, -SCHOOL_TREND_DAYS)),
  };
}

/** The date key before which rows are pruned. */
export function schoolTrendPruneBefore(todayKey: string): string {
  return formatLocalDateKey(addDays(parseLocalDateKey(todayKey), -SCHOOL_TREND_KEEP_DAYS));
}

function perTutor(c: SchoolTrendCounts): number | null {
  return learnersPerTutor(c.assignedAralLearners, c.aralTutors);
}

/** Every chip today\'s figures earn against `before`; none without a baseline. */
export function schoolTrendChips(
  now: SchoolTrendCounts,
  before: SchoolTrendCounts | null,
): Partial<Record<SchoolTrendKey, GrowthChip>> {
  if (!before) return {};
  const chips: Partial<Record<SchoolTrendKey, GrowthChip>> = {};
  for (const key of Object.keys(RULES) as SchoolTrendKey[]) {
    if (key === "learnersPerTutor") {
      const a = perTutor(now);
      const b = perTutor(before);
      if (a !== null && b !== null && b > 0) chips[key] = trendChip(a, b, RULES[key]);
      continue;
    }
    chips[key] = trendChip(now[key], before[key], RULES[key]);
  }
  return chips;
}
