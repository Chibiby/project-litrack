import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cachedQuery } from "@/lib/cache/unstable";
import { teacherDashboard } from "@/lib/cache/tags";
import {
  addDays,
  formatLocalDateKey,
  parseLocalDateKey,
  schoolToday,
} from "@/lib/date-keys";
import {
  monthBounds,
  teacherGradeFilter,
  teacherLearnerFilter,
  weekBounds,
  type TeacherOpts,
} from "@/lib/dashboard/aggregates";
import {
  MONTH_WINDOW_DAYS,
  shapeAttendanceTrend,
  type AttendanceTrend,
} from "@/lib/dashboard/attendance-trend";
import {
  monthKeysBetween,
  shapeReadingTrend,
  type ReadingTrendPoint,
  type ReadingTrendRow,
} from "@/lib/dashboard/admin-bento-shape";
import { schoolTrendPruneBefore, schoolTrendWindow } from "@/lib/dashboard/school-trend-shape";
import {
  teacherTrendChips,
  type TeacherTrendChips,
  type TeacherTrendCounts,
} from "@/lib/dashboard/teacher-trend-shape";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";

/**
 * The teacher dashboard's figures beyond `getTeacherOverview`, for the admin
 * and School Head layout (owner 2026-12-03): the grade chart split by ARAL,
 * the learners to follow up, how many ARAL learners have attendance this week,
 * and the attendance and reading trends. Scoped like the overview: the
 * teacher's grades, narrowed to learners in their care.
 */

export type FollowUpLearner = {
  id: string;
  gradeLevelId: string;
  name: string;
  /** Why they are listed, e.g. "Absent 3 days this week". */
  note: string;
};

export type TeacherBento = {
  /** ARAL learners with at least one attendance mark this week. */
  attendanceMarked: number;
  grades: { name: string; aral: number; other: number }[];
  followUp: FollowUpLearner[];
  attendance: AttendanceTrend;
  reading: ReadingTrendPoint[];
};

/** The follow-up list stops here; the roster holds everyone. */
export const FOLLOW_UP_LIMIT = 20;

/** Absences this week at or above this put a learner on the follow-up list. */
const ABSENCE_FOLLOW_UP = 2;

/** "G3" → "Grade 3"; unknown values pass through. */
function gradeName(type: string): string {
  return GRADE_LEVEL_LABELS[type] ?? type;
}

export async function getTeacherBento(opts: TeacherOpts): Promise<TeacherBento> {
  const now = schoolToday();
  const todayKey = formatLocalDateKey(now);
  const { schoolId, teacherId, isSuperAdmin } = opts;

  return cachedQuery(
    async () => {
      const today = schoolToday();
      const { start: weekStart, end: weekEnd } = weekBounds(today);
      const { start: monthStart, end: monthEnd } = monthBounds(today);
      const [grades, schoolGrades, year] = await Promise.all([
        prisma.gradeLevel.findMany({
          where: teacherGradeFilter(opts),
          select: { id: true },
        }),
        // Every grade the school runs, so "Learners by grade" shows the
        // teacher's empty grades at 0 instead of leaving them off the chart.
        prisma.gradeLevel.findMany({
          where: { schoolId, deletedAt: null, type: { not: "FLOATING" } },
          select: { type: true },
        }),
        prisma.schoolYear.findFirst({
          where: { schoolId, isActive: true },
          select: { startDate: true },
        }),
      ]);
      const gradeIds = grades.map((g) => g.id);
      const yearStartKey = year ? formatLocalDateKey(year.startDate) : null;
      // Kinder first, then G1, G2 … G12 by number.
      const gradeOrder = (type: string) =>
        type === "KINDER" ? -1 : Number(type.replace(/\D/g, "")) || 99;
      const byGrade = new Map<string, { aral: number; other: number }>();
      for (const g of schoolGrades) byGrade.set(g.type, { aral: 0, other: 0 });
      const toGradeRows = () =>
        [...byGrade.entries()]
          .sort(([a], [b]) => gradeOrder(a) - gradeOrder(b))
          .map(([type, n]) => ({ name: gradeName(type), ...n }));
      const empty: TeacherBento = {
        attendanceMarked: 0,
        grades: toGradeRows(),
        followUp: [],
        attendance: shapeAttendanceTrend(new Map(), today, yearStartKey),
        reading: [],
      };
      if (gradeIds.length === 0) return empty;

      const careFilter = teacherLearnerFilter(opts);
      const learners = await prisma.learner.findMany({
        where: {
          schoolId,
          gradeLevelId: { in: gradeIds },
          deletedAt: null,
          archivedAt: null,
          ...careFilter,
        },
        select: {
          id: true,
          fullName: true,
          gradeLevelId: true,
          isAralLearner: true,
          gradeLevel: { select: { type: true } },
          aralProfile: { select: { id: true } },
          _count: {
            select: {
              attendances: { where: { date: { gte: weekStart, lt: weekEnd } } },
              readingLevels: { where: { weekStart: { gte: monthStart, lt: monthEnd } } },
            },
          },
          attendances: {
            where: { date: { gte: weekStart, lt: weekEnd }, status: "ABSENT" },
            select: { date: true },
          },
        },
        orderBy: { fullName: "asc" },
      });

      const monthSince = addDays(today, -(MONTH_WINDOW_DAYS - 1));
      const yearSince = yearStartKey ? parseLocalDateKey(yearStartKey) : monthSince;
      const attendanceSince = yearSince < monthSince ? yearSince : monthSince;
      const aralIds = learners.filter((l) => l.isAralLearner).map((l) => l.id);

      const [attendanceRows, readingRows] = await Promise.all([
        prisma.attendance.groupBy({
          by: ["date", "status"],
          where: {
            date: { gte: attendanceSince },
            learner: {
              schoolId,
              gradeLevelId: { in: gradeIds },
              deletedAt: null,
              ...careFilter,
            },
          },
          _count: { _all: true },
        }),
        yearStartKey && aralIds.length > 0
          ? prisma.$queryRaw<ReadingTrendRow[]>(Prisma.sql`
              WITH recs AS (
                SELECT to_char(r."weekStart", 'YYYY-MM') AS month, r."learnerId",
                       r."filipinoProfile"::text AS fil, r."englishProfile"::text AS eng
                  FROM "ReadingLevelRecord" r
                 WHERE r."learnerId" = ANY(${aralIds})
                   AND r."weekStart" >= ${new Date(`${yearStartKey.slice(0, 7)}-01T00:00:00Z`)}
              )
              SELECT month, 'FILIPINO' AS language, fil AS level, COUNT(DISTINCT "learnerId")::int AS learners
                FROM recs WHERE fil IS NOT NULL GROUP BY month, fil
              UNION ALL
              SELECT month, 'ENGLISH' AS language, eng AS level, COUNT(DISTINCT "learnerId")::int AS learners
                FROM recs WHERE eng IS NOT NULL GROUP BY month, eng`)
          : Promise.resolve([] as ReadingTrendRow[]),
      ]);

      for (const l of learners) {
        const row = byGrade.get(l.gradeLevel.type) ?? { aral: 0, other: 0 };
        if (l.isAralLearner) row.aral += 1;
        else row.other += 1;
        byGrade.set(l.gradeLevel.type, row);
      }
      const gradeRows = toGradeRows();

      // ARAL learners only: attendance, reading levels and profiles are ARAL work.
      const absent: FollowUpLearner[] = [];
      const noReading: FollowUpLearner[] = [];
      const noProfile: FollowUpLearner[] = [];
      for (const l of learners) {
        if (!l.isAralLearner) continue;
        const base = { id: l.id, gradeLevelId: l.gradeLevelId, name: l.fullName };
        const days = l.attendances.length;
        if (days >= ABSENCE_FOLLOW_UP) {
          absent.push({ ...base, note: `Absent ${days} days this week` });
        } else if (l._count.readingLevels === 0) {
          noReading.push({ ...base, note: "Reading level not recorded this month" });
        } else if (!l.aralProfile) {
          noProfile.push({ ...base, note: "No ARAL profile yet" });
        }
      }

      // `date` is `@db.Date` (UTC midnight), so its ISO prefix is the stored day.
      const statusByKey = new Map<string, Record<string, number>>();
      for (const r of attendanceRows) {
        const key = new Date(r.date).toISOString().slice(0, 10);
        const byStatus = statusByKey.get(key) ?? {};
        byStatus[r.status] = (byStatus[r.status] ?? 0) + r._count._all;
        statusByKey.set(key, byStatus);
      }

      return {
        attendanceMarked: learners.filter(
          (l) => l.isAralLearner && l._count.attendances > 0,
        ).length,
        grades: gradeRows,
        followUp: [...absent, ...noReading, ...noProfile].slice(0, FOLLOW_UP_LIMIT),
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
      keyParts: ["teacher-bento-v1", schoolId, teacherId, String(isSuperAdmin), todayKey],
      tags: [teacherDashboard(teacherId)],
      profile: "aggregate",
    },
  );
}

const COUNT_FIELDS = {
  learners: true,
  aralLearners: true,
  pendingProfiles: true,
  readingDue: true,
  attendanceMarked: true,
  readingRecorded: true,
  profilesDone: true,
  tasksDone: true,
} as const;

/**
 * Stores today's figures for one teacher (a later render the same day
 * overwrites them), prunes that teacher's rows past 30 days, and returns the
 * chips against the row from a week ago. Never throws: the chips are extra,
 * so a failure shows "No trend yet".
 */
export async function recordAndCompareTeacherTrend(
  teacherId: string,
  schoolId: string,
  todayKey: string,
  counts: TeacherTrendCounts,
): Promise<TeacherTrendChips> {
  const { from, to } = schoolTrendWindow(todayKey);
  try {
    const [baseline] = await Promise.all([
      prisma.teacherDailySnapshot.findFirst({
        where: { teacherId, dateKey: { gte: from, lte: to } },
        orderBy: { dateKey: "desc" },
        select: COUNT_FIELDS,
      }),
      prisma.teacherDailySnapshot.upsert({
        where: { teacherId_dateKey: { teacherId, dateKey: todayKey } },
        create: { teacherId, schoolId, dateKey: todayKey, ...counts },
        update: counts,
        select: { dateKey: true },
      }),
      prisma.teacherDailySnapshot.deleteMany({
        where: { teacherId, dateKey: { lt: schoolTrendPruneBefore(todayKey) } },
      }),
    ]);
    return teacherTrendChips(counts, baseline);
  } catch (err) {
    console.error("[recordAndCompareTeacherTrend] snapshot failed:", err);
    return {};
  }
}
