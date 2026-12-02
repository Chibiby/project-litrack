import "server-only";
import { prisma } from "@/lib/prisma";
import {
  schoolTrendChips,
  schoolTrendPruneBefore,
  schoolTrendWindow,
  type SchoolTrendCounts,
  type SchoolTrendKey,
} from "@/lib/dashboard/school-trend-shape";
import type { GrowthChip } from "@/lib/dashboard/admin-bento-shape";
import type { SchoolHeadBento } from "@/lib/dashboard/school-head-bento";
import type { MonitoringCounts } from "@/lib/monitoring/counts";

export type SchoolTrendChips = Partial<Record<SchoolTrendKey, GrowthChip>>;

/** Today's figures for the snapshot, or null when either read failed. */
export function schoolTrendCounts(
  bento: SchoolHeadBento | null,
  monitoring: MonitoringCounts | null,
): SchoolTrendCounts | null {
  if (!bento || !monitoring) return null;
  const assigned = bento.tutorLoad.reduce((sum, t) => sum + t.learners, 0);
  return {
    enrolledLearners: bento.enrolledLearners,
    aralLearners: bento.aralLearners,
    aralTutors: bento.aralTutors,
    assignedAralLearners: assigned,
    compliantTeachers: monitoring.teachers - monitoring.teachersWithPending,
    activeTeachers: bento.teachers.signedIn30d,
    tutorsBehind: monitoring.aralTeachersWithPending,
    discrepancies: monitoring.discrepancyTotal,
  };
}

const COUNT_FIELDS = {
  enrolledLearners: true,
  aralLearners: true,
  aralTutors: true,
  assignedAralLearners: true,
  compliantTeachers: true,
  activeTeachers: true,
  tutorsBehind: true,
  discrepancies: true,
} as const;

/**
 * Stores today's figures for one school (one row per school per day; a later
 * render the same day overwrites it), prunes that school's rows past the
 * keep window, and returns the chips against the row from a week ago.
 * Never throws: the chips are extra, so a failure shows "No trend yet".
 */
export async function recordAndCompareSchoolTrend(
  schoolId: string,
  todayKey: string,
  counts: SchoolTrendCounts | null,
): Promise<SchoolTrendChips> {
  if (!counts) return {};
  const { from, to } = schoolTrendWindow(todayKey);
  try {
    const [baseline] = await Promise.all([
      prisma.schoolDailySnapshot.findFirst({
        where: { schoolId, dateKey: { gte: from, lte: to } },
        orderBy: { dateKey: "desc" },
        select: COUNT_FIELDS,
      }),
      prisma.schoolDailySnapshot.upsert({
        where: { schoolId_dateKey: { schoolId, dateKey: todayKey } },
        create: { schoolId, dateKey: todayKey, ...counts },
        update: counts,
        select: { dateKey: true },
      }),
      prisma.schoolDailySnapshot.deleteMany({
        where: { schoolId, dateKey: { lt: schoolTrendPruneBefore(todayKey) } },
      }),
    ]);
    return schoolTrendChips(counts, baseline);
  } catch (err) {
    console.error("[recordAndCompareSchoolTrend] snapshot failed:", err);
    return {};
  }
}
