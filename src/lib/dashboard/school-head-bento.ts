import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cachedQuery } from "@/lib/cache/unstable";
import { schoolDashboard } from "@/lib/cache/tags";
import {
  addDays,
  formatLocalDateKey,
  parseLocalDateKey,
  schoolToday,
} from "@/lib/date-keys";
import { ACTIVE_ENROLLED_LEARNER_SQL } from "@/lib/summary/queries/population";
import {
  MONTH_WINDOW_DAYS,
  shapeAttendanceTrend,
  type AttendanceTrend,
} from "@/lib/dashboard/attendance-trend";
import {
  learnersPerTutor,
  monthKeysBetween,
  shapeReadingTrend,
  type ReadingTrendPoint,
  type ReadingTrendRow,
} from "@/lib/dashboard/admin-bento-shape";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";

/**
 * The School Head dashboard's figures, in the Super Admin dashboard's layout
 * (owner 2026-12-01): the same data, for this school only, with teachers where
 * the division view lists schools.
 *
 * Every query carries `schoolId`; the cache key does too.
 */

export type TutorLoadRow = {
  teacherId: string;
  name: string;
  learners: number;
};

export type SchoolHeadBento = {
  /** The school's active school year, or null when none is set. */
  schoolYear: string | null;
  /** Learners with an ACTIVE or COMPLETED enrollment in the active school year. */
  enrolledLearners: number;
  aralLearners: number;
  /** Approved, active tutors holding at least one ARAL learner. */
  aralTutors: number;
  /** ARAL learners with a counted tutor, over those tutors; null with no tutors. */
  learnersPerTutor: number | null;
  /** Active teachers, and how many signed in during the last 30 days. */
  teachers: { active: number; signedIn30d: number };
  /** Enrolled learners per grade, split into ARAL and the rest. */
  grades: { name: string; aral: number; other: number }[];
  /** Every counted tutor with their ARAL learners, most learners first. */
  tutorLoad: TutorLoadRow[];
  attendance: AttendanceTrend;
  reading: ReadingTrendPoint[];
};

/** A learner's ARAL tutor counts only when approved, active and not deleted (alias `u`). */
const COUNTED_TUTOR_SQL = Prisma.sql`
  u."role" = 'TEACHER' AND u."deletedAt" IS NULL AND u."isActive" = true
  AND u."approvalStatus" = 'APPROVED'`;

/** "Grade 3" → "G3", "Kinder" → "K"; the chart's axis has little room. */
function shortGrade(type: string): string {
  if (type === "KINDER") return "K";
  return /^G\d+$/.test(type) ? type : (GRADE_LEVEL_LABELS[type] ?? type);
}

export async function getSchoolHeadBento(
  schoolId: string,
): Promise<SchoolHeadBento> {
  const todayKey = formatLocalDateKey(schoolToday());
  return cachedQuery(
    async () => {
      const today = schoolToday();
      const year = await prisma.schoolYear.findFirst({
        where: { schoolId, isActive: true },
        select: { id: true, label: true, startDate: true },
      });
      const yearStartKey = year ? formatLocalDateKey(year.startDate) : null;
      const signedInSince = addDays(today, -29);

      const monthSince = addDays(today, -(MONTH_WINDOW_DAYS - 1));
      const yearSince = yearStartKey
        ? parseLocalDateKey(yearStartKey)
        : monthSince;
      const attendanceSince = yearSince < monthSince ? yearSince : monthSince;

      const [
        enrolled,
        aral,
        tutors,
        teacherCounts,
        grades,
        attendanceRows,
        readingRows,
      ] = await Promise.all([
        year
          ? prisma.enrollment.count({
              where: {
                schoolId,
                schoolYearId: year.id,
                status: { in: ["ACTIVE", "COMPLETED"] },
                learner: { deletedAt: null },
              },
            })
          : Promise.resolve(0),
        prisma.$queryRaw<{ n: number }[]>(Prisma.sql`
            SELECT COUNT(*)::int AS n FROM "Learner" l
             WHERE l."schoolId" = ${schoolId} AND ${ACTIVE_ENROLLED_LEARNER_SQL}
               AND l."isAralLearner" = true`),
        prisma.$queryRaw<
          { teacherId: string; name: string; learners: number }[]
        >(Prisma.sql`
            SELECT u."id" AS "teacherId", u."fullName" AS name, COUNT(*)::int AS learners
              FROM "Learner" l
              JOIN "User" u ON u."id" = l."aralTeacherId"
             WHERE l."schoolId" = ${schoolId} AND ${ACTIVE_ENROLLED_LEARNER_SQL}
               AND l."isAralLearner" = true AND ${COUNTED_TUTOR_SQL}
             GROUP BY u."id", u."fullName"
             ORDER BY COUNT(*) DESC, u."fullName"`),
        prisma.$queryRaw<{ active: number; signedIn: number }[]>(Prisma.sql`
            SELECT COUNT(*)::int AS active,
                   COUNT(*) FILTER (WHERE u."lastLoginAt" >= ${signedInSince})::int AS "signedIn"
              FROM "User" u
             WHERE u."schoolId" = ${schoolId} AND ${COUNTED_TUTOR_SQL}`),
        prisma.$queryRaw<
          { type: string; total: number; aral: number }[]
        >(Prisma.sql`
            SELECT g."type"::text AS type, COUNT(l."id")::int AS total,
                   COUNT(l."id") FILTER (WHERE l."isAralLearner")::int AS aral
              FROM "GradeLevel" g
              -- Every grade the school runs, at 0 when it has no learners.
              LEFT JOIN "Learner" l
                ON l."gradeLevelId" = g."id" AND l."schoolId" = ${schoolId}
               AND ${ACTIVE_ENROLLED_LEARNER_SQL}
             WHERE g."schoolId" = ${schoolId} AND g."deletedAt" IS NULL
               AND g."type" <> 'FLOATING'
             GROUP BY g."type"
             ORDER BY g."type"`),
        prisma.attendance.groupBy({
          by: ["date", "status"],
          where: { date: { gte: attendanceSince }, learner: { schoolId } },
          _count: { _all: true },
        }),
        yearStartKey
          ? prisma.$queryRaw<ReadingTrendRow[]>(Prisma.sql`
                WITH recs AS (
                  SELECT to_char(r."weekStart", 'YYYY-MM') AS month, r."learnerId",
                         r."filipinoProfile"::text AS fil, r."englishProfile"::text AS eng
                    FROM "ReadingLevelRecord" r
                    JOIN "Learner" l ON l."id" = r."learnerId"
                   WHERE l."schoolId" = ${schoolId} AND l."deletedAt" IS NULL
                     AND r."weekStart" >= ${new Date(`${yearStartKey.slice(0, 7)}-01T00:00:00Z`)}
                )
                SELECT month, 'FILIPINO' AS language, fil AS level, COUNT(DISTINCT "learnerId")::int AS learners
                  FROM recs WHERE fil IS NOT NULL GROUP BY month, fil
                UNION ALL
                SELECT month, 'ENGLISH' AS language, eng AS level, COUNT(DISTINCT "learnerId")::int AS learners
                  FROM recs WHERE eng IS NOT NULL GROUP BY month, eng`)
          : Promise.resolve([] as ReadingTrendRow[]),
      ]);

      // `date` is `@db.Date` (UTC midnight), so its ISO prefix is the stored day.
      const statusByKey = new Map<string, Record<string, number>>();
      for (const r of attendanceRows) {
        const key = new Date(r.date).toISOString().slice(0, 10);
        const byStatus = statusByKey.get(key) ?? {};
        byStatus[r.status] = (byStatus[r.status] ?? 0) + r._count._all;
        statusByKey.set(key, byStatus);
      }

      const tutorLoad = tutors.map((t) => ({
        teacherId: t.teacherId,
        name: t.name,
        learners: Number(t.learners),
      }));
      const assigned = tutorLoad.reduce((sum, t) => sum + t.learners, 0);

      return {
        schoolYear: year?.label ?? null,
        enrolledLearners: enrolled,
        aralLearners: Number(aral[0]?.n ?? 0),
        aralTutors: tutorLoad.length,
        learnersPerTutor: learnersPerTutor(assigned, tutorLoad.length),
        teachers: {
          active: Number(teacherCounts[0]?.active ?? 0),
          signedIn30d: Number(teacherCounts[0]?.signedIn ?? 0),
        },
        grades: grades.map((g) => ({
          name: shortGrade(g.type),
          aral: Number(g.aral),
          other: Number(g.total) - Number(g.aral),
        })),
        tutorLoad,
        attendance: shapeAttendanceTrend(statusByKey, today, yearStartKey),
        reading: yearStartKey
          ? shapeReadingTrend(
              readingRows.map((r) => ({ ...r, learners: Number(r.learners) })),
              monthKeysBetween(yearStartKey.slice(0, 7), todayKey.slice(0, 7)),
            )
          : [],
      };
    },
    {
      keyParts: ["school-head-bento-v1", schoolId, todayKey],
      tags: [schoolDashboard(schoolId)],
      profile: "aggregate",
    },
  );
}
