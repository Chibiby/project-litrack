import { trendChip, type GrowthChip } from "@/lib/dashboard/admin-bento-shape";

/**
 * The teacher dashboard's "since last week" chips (owner 2026-12-03). The
 * figures are stored once a day per teacher (`TeacherDailySnapshot`, written
 * when the dashboard renders); this file decides what they mean. The baseline
 * window and pruning are the School Head's (`school-trend-shape.ts`).
 */
export type TeacherTrendCounts = {
  learners: number;
  aralLearners: number;
  pendingProfiles: number;
  readingDue: number;
  attendanceMarked: number;
  readingRecorded: number;
  profilesDone: number;
  tasksDone: number;
};

export type TeacherTrendKey = keyof TeacherTrendCounts;
export type TeacherTrendChips = Partial<Record<TeacherTrendKey, GrowthChip>>;

/**
 * Which way is good, and whether the chip is a percentage. Roster totals and
 * attendance read as percentages; the smaller to-do counts read as counts
 * ("−2", not "−33%"). Pending profiles and reading levels due are work left,
 * so down is good.
 */
const RULES: Record<TeacherTrendKey, { higherIsGood: boolean; percent: boolean }> = {
  learners: { higherIsGood: true, percent: true },
  aralLearners: { higherIsGood: true, percent: true },
  pendingProfiles: { higherIsGood: false, percent: false },
  readingDue: { higherIsGood: false, percent: false },
  attendanceMarked: { higherIsGood: true, percent: true },
  readingRecorded: { higherIsGood: true, percent: false },
  profilesDone: { higherIsGood: true, percent: false },
  tasksDone: { higherIsGood: true, percent: false },
};

/** Every chip today's figures earn against `before`; none without a baseline. */
export function teacherTrendChips(
  now: TeacherTrendCounts,
  before: TeacherTrendCounts | null,
): TeacherTrendChips {
  if (!before) return {};
  const chips: TeacherTrendChips = {};
  for (const key of Object.keys(RULES) as TeacherTrendKey[]) {
    chips[key] = trendChip(now[key], before[key], RULES[key]);
  }
  return chips;
}
