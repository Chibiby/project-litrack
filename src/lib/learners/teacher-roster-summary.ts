import "server-only";

import type { AttendanceStatus, Prisma, ReadingProfile } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDays, schoolToday } from "@/lib/date-keys";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { aralLearnerScope, teacherLearnerScope } from "@/lib/teachers/scope";

/**
 * The teacher Learners page's stat group (owner request 2026-12-03): the
 * teacher's active learners as the headline, four breakdown figures, and how
 * those learners spread over grades and sections.
 */
export type TeacherRosterSummary = {
  learners: number;
  aralLearners: number;
  /** ARAL learners this teacher tutors with no ARAL Profile yet (the dashboard's Pending profiles). */
  pendingProfiles: number;
  /** Learners in the bottom two reading bands, in English or Filipino. */
  lowReading: number;
  /** ARAL learners present on under 75% of recorded days in the last 30 days. */
  lowAttendance: number;
  /** "G1-Flores": learners per grade and section, largest first. */
  bySection: { name: string; value: number }[];
};

/** The two lowest reading bands, in either language. */
export const LOW_READING_PROFILES: readonly ReadingProfile[] = [
  "NON_DECODER_LOW_EMERGENT",
  "FRUSTRATION_HIGH_EMERGENT",
];

/** Attendance window and threshold for "low attendance". */
export const LOW_ATTENDANCE_DAYS = 30;
export const LOW_ATTENDANCE_RATE = 0.75;

/** A late learner came to class, so late counts as present. */
const PRESENT: ReadonlySet<AttendanceStatus> = new Set(["PRESENT", "LATE"]);

/**
 * Learners whose present days fall under the threshold of their recorded
 * days. A learner with no recorded day is not counted: there is no rate.
 */
export function countLowAttendance(
  rows: readonly { learnerId: string; status: AttendanceStatus; count: number }[],
  threshold = LOW_ATTENDANCE_RATE,
): number {
  const tally = new Map<string, { present: number; recorded: number }>();
  for (const row of rows) {
    const t = tally.get(row.learnerId) ?? { present: 0, recorded: 0 };
    t.recorded += row.count;
    if (PRESENT.has(row.status)) t.present += row.count;
    tally.set(row.learnerId, t);
  }
  let low = 0;
  for (const t of tally.values()) {
    if (t.recorded > 0 && t.present / t.recorded < threshold) low += 1;
  }
  return low;
}

/** "Grade 3" → "G3", "Kinder" → "K". */
export function shortGrade(gradeType: string): string {
  const label = GRADE_LEVEL_LABELS[gradeType] ?? gradeType;
  if (label === "Kinder") return "K";
  const m = /^Grade (\d+)$/.exec(label);
  return m ? `G${m[1]}` : label;
}

/**
 * Ring slices: "G1-Flores" per section, a grade's learners with no section
 * as "G1-No section", largest first, ties by name.
 */
export function sectionSlices(
  groups: readonly { gradeType: string; sectionName: string | null; count: number }[],
): { name: string; value: number }[] {
  const merged = new Map<string, number>();
  for (const g of groups) {
    if (g.count <= 0) continue;
    const name = `${shortGrade(g.gradeType)}-${g.sectionName ?? "No section"}`;
    merged.set(name, (merged.get(name) ?? 0) + g.count);
  }
  return [...merged.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export async function getTeacherRosterSummary({
  assignedGradeIds,
  teacherId,
  isSuperAdmin,
  now = new Date(),
}: {
  assignedGradeIds: string[];
  teacherId: string;
  isSuperAdmin: boolean;
  now?: Date;
}): Promise<TeacherRosterSummary> {
  // The same learners the roster lists on its "All" tab.
  const base: Prisma.LearnerWhereInput = {
    gradeLevelId: { in: assignedGradeIds },
    deletedAt: null,
    archivedAt: null,
    ...(isSuperAdmin ? {} : teacherLearnerScope(teacherId)),
  };
  const since = addDays(schoolToday(now), -LOW_ATTENDANCE_DAYS);

  const [learners, aralLearners, pendingProfiles, lowReading, attendance, groups] =
    await Promise.all([
      prisma.learner.count({ where: base }),
      prisma.learner.count({ where: { ...base, isAralLearner: true } }),
      // ARAL tutor scope, like the dashboard: only the learner's ARAL tutor saves the profile.
      prisma.learner.count({
        where: {
          gradeLevelId: { in: assignedGradeIds },
          deletedAt: null,
          archivedAt: null,
          ...(isSuperAdmin ? {} : aralLearnerScope(teacherId)),
          isAralLearner: true,
          aralProfile: null,
        },
      }),
      prisma.learner.count({
        where: {
          AND: [
            base,
            {
              OR: [
                { englishReadingProfile: { in: [...LOW_READING_PROFILES] } },
                { filipinoReadingProfile: { in: [...LOW_READING_PROFILES] } },
              ],
            },
          ],
        },
      }),
      prisma.attendance.groupBy({
        by: ["learnerId", "status"],
        where: { date: { gte: since }, learner: { ...base, isAralLearner: true } },
        _count: { _all: true },
      }),
      prisma.learner.groupBy({
        by: ["gradeLevelId", "sectionId"],
        where: base,
        _count: { _all: true },
      }),
    ]);

  const gradeIds = [...new Set(groups.map((g) => g.gradeLevelId))];
  const sectionIds = [...new Set(groups.map((g) => g.sectionId).filter((id): id is string => id !== null))];
  const [grades, sections] = await Promise.all([
    gradeIds.length
      ? prisma.gradeLevel.findMany({ where: { id: { in: gradeIds } }, select: { id: true, type: true } })
      : [],
    sectionIds.length
      ? prisma.section.findMany({ where: { id: { in: sectionIds } }, select: { id: true, name: true } })
      : [],
  ]);
  const gradeType = new Map(grades.map((g) => [g.id, g.type as string]));
  const sectionName = new Map(sections.map((s) => [s.id, s.name]));

  return {
    learners,
    aralLearners,
    pendingProfiles,
    lowReading,
    lowAttendance: countLowAttendance(
      attendance.map((a) => ({ learnerId: a.learnerId, status: a.status, count: a._count._all })),
    ),
    bySection: sectionSlices(
      groups.map((g) => ({
        gradeType: gradeType.get(g.gradeLevelId) ?? "",
        sectionName: g.sectionId ? (sectionName.get(g.sectionId) ?? null) : null,
        count: g._count._all,
      })),
    ),
  };
}
