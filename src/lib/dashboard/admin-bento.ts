import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cachedQuery } from "@/lib/cache/unstable";
import { adminDashboard } from "@/lib/cache/tags";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { ACTIVE_ENROLLED_LEARNER_SQL } from "@/lib/summary/queries/population";
import { ADMIN_DASHBOARD_TTL } from "@/lib/dashboard/aggregates";
import type { AdminScope } from "@/lib/auth/admin-scope";
import { DIVISION_SCOPE, dashboardFence, type DashboardFence } from "@/lib/dashboard/admin-fence";
import { countLiveSchools, getSchoolActivityRows } from "@/lib/admin/school-activity";
import { isSchoolActive } from "@/lib/admin/school-activity-shape";
import {
  growthBaselineKey,
  growthChips,
  learnersPerTutor,
  monthKeysBetween,
  perTutorChip,
  shapeReadingTrend,
  type ReadingTrendPoint,
  type ReadingTrendRow,
  pickCurrentSchoolYear,
  schoolYearOptions,
  type BentoCounts,
  type BentoKey,
  type GrowthChip,
} from "@/lib/dashboard/admin-bento-shape";

/**
 * The Super Admin dashboard's headline figures and the daily snapshot behind
 * their growth chips. Pure rules live in `admin-bento-shape.ts`.
 *
 * Every figure counts live schools only, inside one `DashboardFence`: the
 * whole division for the Division Admin, their districts for a District
 * Admin. Every helper takes the fence's SQL (`AND …` on the `s` alias). The
 * daily snapshot is division-wide, so a district view shows no growth chips
 * and no snapshot figures for a past year.
 */

/** The division's fence, for the daily snapshot (real schools only). */
const DIVISION_SQL = Prisma.sql`AND s."isDemo" = false`;

/** Active school-year labels with how many live schools have each active. */
async function activeSchoolYearLabels(
  fence: Prisma.Sql
): Promise<{ label: string; schools: number }[]> {
  const rows = await prisma.$queryRaw<{ label: string; schools: number }[]>(Prisma.sql`
    SELECT sy."label", COUNT(*)::int AS schools
      FROM "SchoolYear" sy
      JOIN "School" s ON s."id" = sy."schoolId"
     WHERE sy."isActive" = true AND s."deletedAt" IS NULL ${fence}
     GROUP BY sy."label"`);
  return rows.map((r) => ({ label: r.label, schools: Number(r.schools) }));
}

/** Every school-year label the division knows, from schools and the Division Admin's durations. */
async function knownSchoolYearLabels(fence: Prisma.Sql): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ label: string }[]>(Prisma.sql`
    SELECT DISTINCT sy."label"
      FROM "SchoolYear" sy
      JOIN "School" s ON s."id" = sy."schoolId"
     WHERE s."deletedAt" IS NULL ${fence}
    UNION
    SELECT "label" FROM "DivisionSchoolYear"`);
  return rows.map((r) => r.label);
}

/**
 * Learners enrolled in a school-year label: distinct learners with an ACTIVE
 * or COMPLETED enrollment in a school year of that label. Transferred and
 * archived (dropped out, moved out) enrollments are not counted.
 */
async function countEnrolled(label: string, fence: Prisma.Sql): Promise<number> {
  const [row] = await prisma.$queryRaw<{ n: number }[]>(Prisma.sql`
    SELECT COUNT(DISTINCT e."learnerId")::int AS n
      FROM "Enrollment" e
      JOIN "SchoolYear" sy ON sy."id" = e."schoolYearId"
      JOIN "Learner" l ON l."id" = e."learnerId"
      JOIN "School" s ON s."id" = e."schoolId"
     WHERE sy."label" = ${label}
       AND e."status" IN ('ACTIVE', 'COMPLETED')
       AND l."deletedAt" IS NULL
       AND s."deletedAt" IS NULL ${fence}`);
  return Number(row?.n ?? 0);
}

/**
 * Today's ARAL and compliance figures. ARAL learners and tutors use the
 * Division Summary's definitions (`queries/aral.ts`); compliance counts come
 * from each live, active school's state at the last daily check.
 */
async function countCurrent(
  fence: Prisma.Sql
): Promise<Omit<BentoCounts, "enrolledLearners">> {
  const [row] = await prisma.$queryRaw<Record<string, number>[]>(Prisma.sql`
    WITH aral AS (
      SELECT l."aralTeacherId"
        FROM "Learner" l
        JOIN "School" s ON s."id" = l."schoolId"
       WHERE ${ACTIVE_ENROLLED_LEARNER_SQL}
         AND l."isAralLearner" = true
         AND s."deletedAt" IS NULL ${fence}
    ),
    compliance AS (
      SELECT cs."status", cs."flags"
        FROM "SchoolComplianceState" cs
        JOIN "School" s ON s."id" = cs."schoolId"
       WHERE s."deletedAt" IS NULL AND s."isActive" = true ${fence}
    )
    SELECT
      (SELECT COUNT(*) FROM aral)::int AS "aralLearners",
      (SELECT COUNT(DISTINCT u."id")
         FROM aral
         JOIN "User" u ON u."id" = aral."aralTeacherId"
          AND u."role" = 'TEACHER' AND u."deletedAt" IS NULL AND u."isActive" = true
          AND u."approvalStatus" = 'APPROVED')::int AS "aralTutors",
      (SELECT COUNT(*) FROM compliance WHERE "status" = 'COMPLIANT')::int AS "completeDataSchools",
      (SELECT COUNT(*) FROM compliance WHERE 'NO_ENCODED_DATA' = ANY("flags"))::int AS "noDataSchools",
      (SELECT COUNT(*) FROM compliance WHERE 'NOT_UPDATED' = ANY("flags"))::int AS "notUpdatedSchools",
      (SELECT COUNT(*) FROM compliance WHERE 'DISCREPANCIES' = ANY("flags"))::int AS "discrepancySchools"`);
  return {
    aralLearners: Number(row?.aralLearners ?? 0),
    aralTutors: Number(row?.aralTutors ?? 0),
    completeDataSchools: Number(row?.completeDataSchools ?? 0),
    noDataSchools: Number(row?.noDataSchools ?? 0),
    notUpdatedSchools: Number(row?.notUpdatedSchools ?? 0),
    discrepancySchools: Number(row?.discrepancySchools ?? 0),
  };
}

/** Live, active schools that have a compliance state: the whole the compliance counts are part of. */
async function countCheckedSchools(fence: Prisma.Sql): Promise<number> {
  const [row] = await prisma.$queryRaw<{ n: number }[]>(Prisma.sql`
    SELECT COUNT(*)::int AS n
      FROM "SchoolComplianceState" cs
      JOIN "School" s ON s."id" = cs."schoolId"
     WHERE s."deletedAt" IS NULL AND s."isActive" = true ${fence}`);
  return Number(row?.n ?? 0);
}

/**
 * Live schools today, and how many are active over the last 30 days by the
 * Schools page's rule (`isSchoolActive`): at least half of the school's
 * accounts signed in, and at least half of its learners have complete data.
 * Same loaders as that page, so the two numbers always agree. Never the demo tenant.
 */
async function countSchools(fence: DashboardFence): Promise<{ live: number; active: number }> {
  const ids = fence.schoolIds;
  const [rows, live] = await Promise.all([
    getSchoolActivityRows(),
    ids ? Promise.resolve(ids.size) : countLiveSchools(),
  ]);
  const inScope = ids ? rows.filter((r) => ids.has(r.schoolId)) : rows;
  return { live, active: inScope.filter((r) => isSchoolActive(r, "30d")).length };
}

/** A learner's ARAL tutor counts only when approved, active and not deleted (alias `u`). */
const COUNTED_TUTOR_SQL = Prisma.sql`
  u."role" = 'TEACHER' AND u."deletedAt" IS NULL AND u."isActive" = true
  AND u."approvalStatus" = 'APPROVED'`;

/**
 * ARAL learners assigned to a counted tutor: the numerator of "learners per
 * tutor", so learners with no tutor, or a pending one, do not inflate it.
 */
async function countAssignedAralLearners(fence: Prisma.Sql): Promise<number> {
  const [row] = await prisma.$queryRaw<{ n: number }[]>(Prisma.sql`
    SELECT COUNT(*)::int AS n
      FROM "Learner" l
      JOIN "School" s ON s."id" = l."schoolId"
      JOIN "User" u ON u."id" = l."aralTeacherId"
     WHERE ${ACTIVE_ENROLLED_LEARNER_SQL}
       AND l."isAralLearner" = true
       AND s."deletedAt" IS NULL ${fence}
       AND ${COUNTED_TUTOR_SQL}`);
  return Number(row?.n ?? 0);
}

/** One snapshot's figures: the latest on or before `onOrBefore`, or the latest in `schoolYear`. */
async function findSnapshot(
  where: { onOrBefore: string } | { schoolYear: string }
): Promise<BentoCounts | null> {
  const filter =
    "onOrBefore" in where
      ? Prisma.sql`"dateKey" <= ${where.onOrBefore}`
      : Prisma.sql`"schoolYearLabel" = ${where.schoolYear}`;
  const [row] = await prisma.$queryRaw<BentoCounts[]>(Prisma.sql`
    SELECT "enrolledLearners", "aralLearners", "aralTutors", "completeDataSchools",
           "noDataSchools", "notUpdatedSchools", "discrepancySchools"
      FROM "DivisionDailySnapshot"
     WHERE ${filter}
     ORDER BY "dateKey" DESC
     LIMIT 1`);
  return row ?? null;
}

export type AdminBento = {
  /** The label shown, and the dropdown's choices (newest first). */
  schoolYear: string | null;
  schoolYearOptions: string[];
  /** True when `schoolYear` is the division's current year (live figures). */
  isCurrent: boolean;
  /** Null for a figure with no data (a past year before snapshots began). */
  counts: { [K in BentoKey]: number | null };
  chips: Partial<Record<BentoKey | "learnersPerTutor", GrowthChip>>;
  /**
   * ARAL learners per tutor. Current year: learners assigned to an approved
   * tutor over tutors with at least one learner. Past year: the snapshot's ratio.
   */
  learnersPerTutor: number | null;
  /**
   * Schools the compliance figures are counted from, for their progress bars.
   * Current year only; null for a past year (the snapshot does not keep it).
   */
  checkedSchools: number | null;
  /**
   * Live schools today and how many are active over the last 30 days (the
   * Schools page's rule); today's figures whatever the year shown.
   */
  schools: { live: number; active: number };
};

/**
 * The bento stat area for one school year (`requested`), or the current one.
 *
 * Current year: live figures, with chips against the snapshot taken
 * `GROWTH_WINDOW_DAYS` ago. Past year: enrolled learners from that year's
 * enrollments; every other figure from the last snapshot taken in that year,
 * or null when there is none. Past years show no chips.
 *
 * The snapshot is division-wide, so a district scope gets live figures with
 * no chips, and only enrolled learners for a past year.
 */
export async function getAdminBento(
  requested?: string | null,
  scope: AdminScope = DIVISION_SCOPE
): Promise<AdminBento> {
  const fence = await dashboardFence(scope);
  const division = scope.kind === "division";
  return cachedQuery(
    async () => {
      const todayKey = formatLocalDateKey(schoolToday());
      const [active, known, schools] = await Promise.all([
        activeSchoolYearLabels(fence.sql),
        knownSchoolYearLabels(fence.sql),
        countSchools(fence),
      ]);
      const current = pickCurrentSchoolYear(active);
      const options = schoolYearOptions(known, current);
      const schoolYear =
        requested && options.includes(requested) ? requested : (current ?? options[0] ?? null);
      const isCurrent = schoolYear !== null && schoolYear === current;

      if (!schoolYear) {
        return { schoolYear, schoolYearOptions: options, isCurrent, counts: emptyCounts(), chips: {}, learnersPerTutor: null, checkedSchools: null, schools };
      }

      if (isCurrent) {
        const [enrolledLearners, rest, assigned, checkedSchools, baseline] = await Promise.all([
          countEnrolled(schoolYear, fence.sql),
          countCurrent(fence.sql),
          countAssignedAralLearners(fence.sql),
          countCheckedSchools(fence.sql),
          division
            ? findSnapshot({ onOrBefore: growthBaselineKey(todayKey) })
            : Promise.resolve(null),
        ]);
        const counts = { enrolledLearners, ...rest };
        const perTutor = perTutorChip(counts, baseline);
        const chips = { ...growthChips(counts, baseline), ...(perTutor ? { learnersPerTutor: perTutor } : {}) };
        return {
          schoolYear,
          schoolYearOptions: options,
          isCurrent,
          counts,
          chips,
          learnersPerTutor: learnersPerTutor(assigned, counts.aralTutors),
          checkedSchools,
          schools,
        };
      }

      const [enrolledLearners, last] = await Promise.all([
        countEnrolled(schoolYear, fence.sql),
        division ? findSnapshot({ schoolYear }) : Promise.resolve(null),
      ]);
      const counts = last
        ? { ...last, enrolledLearners }
        : { ...emptyCounts(), enrolledLearners };
      const perTutor =
        counts.aralLearners !== null && counts.aralTutors !== null
          ? learnersPerTutor(counts.aralLearners, counts.aralTutors)
          : null;
      return { schoolYear, schoolYearOptions: options, isCurrent, counts, chips: {}, learnersPerTutor: perTutor, checkedSchools: null, schools };
    },
    {
      keyParts: ["admin-bento-v4", `sy:${requested ?? ""}`, fence.key],
      tags: [adminDashboard],
      revalidate: ADMIN_DASHBOARD_TTL,
    }
  );
}

function emptyCounts(): { [K in BentoKey]: number | null } {
  return {
    enrolledLearners: null,
    aralLearners: null,
    aralTutors: null,
    completeDataSchools: null,
    noDataSchools: null,
    notUpdatedSchools: null,
    discrepancySchools: null,
  };
}

/**
 * Write today's snapshot (real schools only). Called by the daily
 * compliance-record cron right after the compliance states are written, so the
 * compliance counts are today's. A second run the same day overwrites the row.
 */
export async function recordDivisionSnapshot(
  todayKey: string = formatLocalDateKey(schoolToday())
): Promise<{ dateKey: string; schoolYearLabel: string | null }> {
  const schoolYearLabel = pickCurrentSchoolYear(await activeSchoolYearLabels(DIVISION_SQL));
  const [enrolledLearners, rest] = await Promise.all([
    schoolYearLabel ? countEnrolled(schoolYearLabel, DIVISION_SQL) : Promise.resolve(0),
    countCurrent(DIVISION_SQL),
  ]);
  const data = { schoolYearLabel, enrolledLearners, ...rest };
  await prisma.divisionDailySnapshot.upsert({
    where: { dateKey: todayKey },
    create: { dateKey: todayKey, ...data },
    update: data,
  });
  return { dateKey: todayKey, schoolYearLabel };
}

/** Enrolled learners per school for one school-year label, for the Export button. */
export async function enrolledBySchool(
  label: string,
  fence: Prisma.Sql
): Promise<{ district: string; school: string; enrolled: number }[]> {
  const rows = await prisma.$queryRaw<{ district: string | null; school: string; enrolled: number }[]>(
    Prisma.sql`
      SELECT s."district", s."name" AS school, COUNT(DISTINCT e."learnerId")::int AS enrolled
        FROM "School" s
        LEFT JOIN "SchoolYear" sy ON sy."schoolId" = s."id" AND sy."label" = ${label}
        LEFT JOIN "Enrollment" e ON e."schoolYearId" = sy."id"
          AND e."status" IN ('ACTIVE', 'COMPLETED')
          AND EXISTS (SELECT 1 FROM "Learner" l WHERE l."id" = e."learnerId" AND l."deletedAt" IS NULL)
       WHERE s."deletedAt" IS NULL ${fence}
       GROUP BY s."id", s."district", s."name"
       ORDER BY s."district" NULLS LAST, s."name"`
  );
  return rows.map((r) => ({
    district: r.district ?? "",
    school: r.school,
    enrolled: Number(r.enrolled),
  }));
}

export type AralLoadRow = {
  schoolId: string;
  name: string;
  learners: number;
  tutors: number;
  perTutor: number;
};

/**
 * Schools with the most ARAL learners per tutor, heaviest first. Counts only
 * learners assigned to an approved, active tutor, and only tutors with at
 * least one such learner: the same rule as the dashboard's average.
 */
export async function getAralLoadBySchool(
  limit = 5,
  scope: AdminScope = DIVISION_SCOPE
): Promise<AralLoadRow[]> {
  const { sql: fence, key } = await dashboardFence(scope);
  return cachedQuery(
    async () => {
      const rows = await prisma.$queryRaw<
        { schoolId: string; name: string; learners: number; tutors: number }[]
      >(Prisma.sql`
        SELECT s."id" AS "schoolId", s."name",
               COUNT(*)::int AS learners,
               COUNT(DISTINCT u."id")::int AS tutors
          FROM "Learner" l
          JOIN "School" s ON s."id" = l."schoolId"
          JOIN "User" u ON u."id" = l."aralTeacherId"
         WHERE ${ACTIVE_ENROLLED_LEARNER_SQL}
           AND l."isAralLearner" = true
           AND s."deletedAt" IS NULL ${fence}
           AND ${COUNTED_TUTOR_SQL}
         GROUP BY s."id", s."name"
         ORDER BY COUNT(*)::float / COUNT(DISTINCT u."id") DESC, s."name"
         LIMIT ${limit}`);
      return rows.map((r) => ({
        schoolId: r.schoolId,
        name: r.name,
        learners: Number(r.learners),
        tutors: Number(r.tutors),
        perTutor: learnersPerTutor(Number(r.learners), Number(r.tutors)) ?? 0,
      }));
    },
    {
      keyParts: ["admin-aral-load-v2", `limit:${limit}`, key],
      tags: [adminDashboard],
      revalidate: ADMIN_DASHBOARD_TTL,
    }
  );
}

/**
 * Learners per reading-level rung for each month of the division's current
 * school year (see `shapeReadingTrend` for the rungs and the language rule).
 * Monthly records are keyed by the 1st of the month; older weekly rows count
 * toward their month, once per learner.
 */
export async function getReadingLevelTrend(scope: AdminScope = DIVISION_SCOPE): Promise<{
  schoolYearLabel: string | null;
  points: ReadingTrendPoint[];
}> {
  const { sql: fence, key } = await dashboardFence(scope);
  const todayKey = formatLocalDateKey(schoolToday());
  return cachedQuery(
    async () => {
      const label = pickCurrentSchoolYear(await activeSchoolYearLabels(fence));
      if (!label) return { schoolYearLabel: null, points: [] };
      const [start] = await prisma.$queryRaw<{ month: string | null }[]>(Prisma.sql`
        SELECT to_char(MIN(sy."startDate"), 'YYYY-MM') AS month
          FROM "SchoolYear" sy
          JOIN "School" s ON s."id" = sy."schoolId"
         WHERE sy."isActive" = true AND sy."label" = ${label}
           AND s."deletedAt" IS NULL ${fence}`);
      if (!start?.month) return { schoolYearLabel: label, points: [] };
      const since = new Date(`${start.month}-01T00:00:00Z`);
      const rows = await prisma.$queryRaw<ReadingTrendRow[]>(Prisma.sql`
        WITH recs AS (
          SELECT to_char(r."weekStart", 'YYYY-MM') AS month, r."learnerId",
                 r."filipinoProfile"::text AS fil, r."englishProfile"::text AS eng
            FROM "ReadingLevelRecord" r
            JOIN "Learner" l ON l."id" = r."learnerId"
            JOIN "School" s ON s."id" = l."schoolId"
           WHERE r."weekStart" >= ${since}
             AND l."deletedAt" IS NULL
             AND s."deletedAt" IS NULL ${fence}
        )
        SELECT month, 'FILIPINO' AS language, fil AS level, COUNT(DISTINCT "learnerId")::int AS learners
          FROM recs WHERE fil IS NOT NULL GROUP BY month, fil
        UNION ALL
        SELECT month, 'ENGLISH' AS language, eng AS level, COUNT(DISTINCT "learnerId")::int AS learners
          FROM recs WHERE eng IS NOT NULL GROUP BY month, eng`);
      const months = monthKeysBetween(start.month, todayKey.slice(0, 7));
      return {
        schoolYearLabel: label,
        points: shapeReadingTrend(
          rows.map((r) => ({ ...r, learners: Number(r.learners) })),
          months
        ),
      };
    },
    {
      keyParts: ["admin-reading-trend-v2", key, todayKey.slice(0, 7)],
      tags: [adminDashboard],
      revalidate: ADMIN_DASHBOARD_TTL,
    }
  );
}
