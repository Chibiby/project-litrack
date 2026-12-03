// Production (pre-admin-release) School Head dashboard queries, kept for the
// School Head dashboard that still runs the previous release. Removed from
// `@/lib/dashboard/aggregates` by the new dashboard; cache keys do not overlap.
import "server-only";
import { prisma } from "@/lib/prisma";
import { READING_PROFILE_LABELS, labelReadingProfile } from "@/lib/constants/enum-labels";
import { cachedQuery } from "@/lib/cache/unstable";
import { weekBounds } from "@/lib/dashboard/aggregates";
import { addDays, formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { addMonths } from "@/lib/month-range";
import { reportingBandValue } from "@/lib/reading/policy";
import { schoolDashboard } from "@/lib/cache/tags";

export type NamedCount = { name: string; value: number };
export type DayCount = { date: string; value: number };

/**
 * The school's civil day `n` days back, at runtime-local midnight. Anchored on
 * `schoolToday()` rather than the runtime clock, which is UTC on Workers and
 * would name the previous day between 00:00 and 08:00 in Manila.
 */
function daysAgo(n: number): Date {
  return addDays(schoolToday(), -n);
}

/** School-wide charts mix K3 + G4+; use combined slash labels. */
function labelProfile(key: string): string {
  return labelReadingProfile(key);
}
export async function getSchoolHeadCharts(schoolId: string) {
  return cachedQuery(
    async () => {
      const since7 = daysAgo(6);
      // `weekStart` holds one anchor per assessment period, not per week — the
      // live writer stores the 1st of the month (`src/lib/actions/reading-level.ts:132-135`).
      // `take: 6` below is what makes the chart correct at any cadence; this
      // floor only caps how much history the scan can reach.
      const readingScanFloor = addMonths(daysAgo(0), -17);

      const [attendanceGrouped, learnersWithProfiles, readingProgress] =
        await Promise.all([
          prisma.attendance.groupBy({
            by: ["date"],
            where: {
              date: { gte: since7 },
              status: { in: ["PRESENT", "LATE"] },
              learner: { schoolId, deletedAt: null },
            },
            _count: { _all: true },
          }),
          // `gradeLevelId` is in the key only so a Grade 1-3 legacy
          // "Developing or Transitioning" can be counted as Developing below.
          prisma.learner.groupBy({
            by: ["gradeLevelId", "englishReadingProfile", "filipinoReadingProfile"],
            where: { schoolId, deletedAt: null, archivedAt: null },
            _count: { _all: true },
          }),
          prisma.readingLevelRecord.groupBy({
            by: ["weekStart"],
            where: {
              learner: { schoolId, deletedAt: null },
              weekStart: { gte: readingScanFloor },
            },
            _count: { _all: true },
            orderBy: { weekStart: "desc" },
            take: 6,
          }),
        ]);

      const presentByDay = new Map(
        attendanceGrouped.map((r) => [
          r.date.toISOString().slice(0, 10),
          r._count._all,
        ])
      );

      const attendanceTrend: DayCount[] = [];
      for (let i = 6; i >= 0; i--) {
        // Window keys are local civil days; `presentByDay` keys are the stored
        // `@db.Date` (UTC-midnight) days. Both name the same calendar day.
        const key = formatLocalDateKey(daysAgo(i));
        attendanceTrend.push({
          date: key.slice(5),
          value: presentByDay.get(key) ?? 0,
        });
      }

      const gradeIds = [...new Set(learnersWithProfiles.map((r) => r.gradeLevelId))];
      const gradeTypeById = new Map(
        gradeIds.length === 0
          ? []
          : (
              await prisma.gradeLevel.findMany({
                where: { id: { in: gradeIds }, schoolId },
                select: { id: true, type: true },
              })
            ).map((g) => [g.id, g.type as string])
      );

      const enMap = new Map<string, number>();
      const filMap = new Map<string, number>();
      for (const row of learnersWithProfiles) {
        const gradeType = gradeTypeById.get(row.gradeLevelId) ?? "";
        // `englishReadingProfile` is null for Kinder/Grade 1/Grade 2 (never collected)
        // and for anyone not yet assessed — neither belongs in a distribution of
        // recorded English bands.
        if (row.englishReadingProfile) {
          const en = reportingBandValue(row.englishReadingProfile, gradeType);
          enMap.set(en, (enMap.get(en) ?? 0) + row._count._all);
        }
        const fil = reportingBandValue(row.filipinoReadingProfile, gradeType);
        filMap.set(fil, (filMap.get(fil) ?? 0) + row._count._all);
      }

      const englishDistribution: NamedCount[] = Object.keys(
        READING_PROFILE_LABELS
      ).map((k) => ({ name: labelProfile(k), value: enMap.get(k) ?? 0 }));
      const filipinoDistribution: NamedCount[] = Object.keys(
        READING_PROFILE_LABELS
      ).map((k) => ({ name: labelProfile(k), value: filMap.get(k) ?? 0 }));

      // Queried newest-first so `take: 6` keeps the 6 most recent periods;
      // reversed on a copy so the series still runs oldest to newest.
      const readingTrend: NamedCount[] = [...readingProgress]
        .reverse()
        .map((r) => ({
          name: r.weekStart.toISOString().slice(0, 10),
          value: r._count._all,
        }));

      return {
        attendanceTrend,
        englishDistribution,
        filipinoDistribution,
        readingTrend,
      };
    },
    {
      keyParts: [
        "school-head-charts-v2",
        schoolId,
        // The windows above are derived from `daysAgo`; so is this, so the key
        // can never name a different day than the window it caches.
        formatLocalDateKey(daysAgo(0)),
      ],
      tags: [schoolDashboard(schoolId)],
      profile: "aggregate",
    }
  );
}

/**
 * School-wide weekly attendance mix for the dashboard donut: present / absent /
 * late / excused / not-yet-marked counts across the current Monday-start school
 * week, over every ARAL learner in the school.
 *
 * `Attendance` rows only ever exist for ARAL learners — `markAttendance`
 * (`src/lib/actions/attendance.ts`) refuses to write one for a non-ARAL
 * learner — so this mirrors `getTeacherAttendanceOverview`'s shape exactly
 * (same status buckets, same `noClass`/expected-marks derivation), just
 * school-scoped instead of teacher-scoped, and it is a different fact from
 * `attendanceTrend` above: that is a rolling 7-day present+late count for a
 * line chart, this is a status *mix* for the current calendar week, including
 * absences and not-yet-marked days a trend line never shows. Reusing
 * `attendanceTrend` would report one fact twice under two different windows,
 * not save a query.
 *
 * `weekBounds` takes `schoolToday()`, not `new Date()`, as its anchor — the
 * plain `new Date()` `getTeacherAttendanceOverview` uses resolves to the
 * previous civil day on a UTC-TZ server between 00:00 and 08:00 Manila time
 * (see `schoolToday`'s doc comment in `src/lib/date-keys.ts`); anchoring on
 * the school's own civil day keeps this aggregate correct in that window.
 *
 * Returns raw counts and the denominator only, never a rounded rate, so a
 * school with no ARAL learners this week renders an honest empty ring instead
 * of a false 0%.
 */
export async function getSchoolHeadAttendanceMix(schoolId: string) {
  const { start, end, schoolDaysElapsed } = weekBounds(schoolToday());

  return cachedQuery(
    async () => {
      const [groups, aralLearners] = await Promise.all([
        prisma.attendance.groupBy({
          by: ["status"],
          where: {
            date: { gte: start, lt: end },
            learner: { schoolId, deletedAt: null },
          },
          _count: { _all: true },
        }),
        prisma.learner.count({
          where: { schoolId, deletedAt: null, archivedAt: null, isAralLearner: true },
        }),
      ]);

      const byStatus = new Map(groups.map((g) => [g.status, g._count._all]));
      const present = byStatus.get("PRESENT") ?? 0;
      const absent = byStatus.get("ABSENT") ?? 0;
      const late = byStatus.get("LATE") ?? 0;
      const excused = byStatus.get("EXCUSED") ?? 0;
      const totalMarks = present + absent + late + excused;

      // Sessions with no record at all — expected marks minus what was entered.
      const expected = aralLearners * schoolDaysElapsed;
      const noClass = Math.max(expected - totalMarks, 0);
      // Rates count only the days someone recorded attendance; unrecorded
      // days stay in `noClass` for the reminder, not in the percentage.
      const denominator = totalMarks;

      return { present, absent, late, excused, noClass, totalMarks, denominator };
    },
    {
      keyParts: ["school-head-attendance-mix-v2", schoolId, formatLocalDateKey(start)],
      tags: [schoolDashboard(schoolId)],
      profile: "aggregate",
    }
  );
}

/**
 * The School Head dashboard's recent-notices card: the five newest
 * announcements.
 *
 * `announcements` changes only through actions that call
 * `revalidateSchoolDashboard`, so `schoolDashboard(schoolId)` is a complete
 * invalidation path for it. `createdAt` is a JSON string out of the cache; the
 * consumer passes it through `toDateKey`, which is typed `Date | string`.
 *
 * The uncached audit tail (`recentAudit`) that used to ride along was removed on
 * 2026-09-27, when `AuditLog` became security-records-only
 * (`SECURITY_AUDIT_ACTIONS`): a school's tail would be near-empty, and the full
 * log is still one click away at `/school-head/audit`.
 */
export async function getSchoolHeadRecentActivity(schoolId: string) {
  return cachedQuery(
    async () => {
      const announcements = await prisma.announcement.findMany({
        where: { schoolId, deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, title: true, createdAt: true },
      });

      return { announcements };
    },
    {
      // `-v3`: the cached value lost `pendingAralProfiles` when the ARAL
      // Profile went dormant. The key parts are otherwise unchanged, so nothing
      // would evict the old two-field entry on its own.
      keyParts: ["school-head-recent-activity-v3", schoolId],
      tags: [schoolDashboard(schoolId)],
      profile: "aggregate",
    }
  );
}
