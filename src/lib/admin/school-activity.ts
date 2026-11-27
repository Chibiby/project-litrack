import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cachedQuery } from "@/lib/cache/unstable";
import { adminAccounts, adminDashboard, schoolsList, supportInbox } from "@/lib/cache/tags";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { languagesForGrade } from "@/lib/reading/policy";
import { populationCte, runSummaryQuery } from "@/lib/summary/queries/population";
import { accountsWhere } from "@/lib/admin/accounts";
import { getDistrictAdminsSummary } from "@/lib/admin/management";
import {
  rateDistrictAdmins,
  type RatedDistrictAdmin,
  type SchoolActivityRow,
} from "@/lib/admin/school-activity-shape";

const DAY_MS = 86_400_000;

type RawRow = {
  school_id: string;
  district: string | null;
  accounts: number;
  s7: number;
  s30: number;
  ssy: number;
  learners: number;
  incomplete: number;
};

/**
 * One row per live, active, non-demo school with what `isSchoolActive` needs:
 * active accounts and how many signed in over each range, enrolled learners
 * and how many have incomplete data (the compliance facet's rule). "This school
 * year" starts at the school's active school year; no active year, no sign-ins.
 * One SQL round trip, cached briefly; the demo tenant is never counted.
 */
export async function getSchoolActivityRows(): Promise<SchoolActivityRow[]> {
  return cachedQuery(
    async () => {
      const now = Date.now();
      const since7 = new Date(now - 7 * DAY_MS);
      const since30 = new Date(now - 30 * DAY_MS);
      const noEnglish = Object.keys(GRADE_LEVEL_LABELS).filter((t) => !languagesForGrade(t).includes("ENGLISH"));
      const rows = await runSummaryQuery<RawRow>(Prisma.sql`
        WITH pop AS (${populationCte({
          aral: false,
          columns: Prisma.sql`
            (l."nutritionalStatus" IS NULL) AS no_nutrition,
            (l."englishReadingProfile" IS NULL) AS no_english`,
        })}),
        popc AS (
          SELECT "schoolId",
                 COUNT(*)::int AS learners,
                 (COUNT(*) FILTER (
                   WHERE no_nutrition OR (no_english AND gt <> ALL(${noEnglish}::text[]))
                 ))::int AS incomplete
          FROM pop GROUP BY 1
        ),
        sy AS (SELECT "schoolId", MIN("startDate") AS start FROM "SchoolYear" WHERE "isActive" = true GROUP BY 1),
        acc AS (
          SELECT u."schoolId",
                 COUNT(*)::int AS accounts,
                 (COUNT(*) FILTER (WHERE u."lastLoginAt" >= ${since7}))::int AS s7,
                 (COUNT(*) FILTER (WHERE u."lastLoginAt" >= ${since30}))::int AS s30,
                 (COUNT(*) FILTER (WHERE u."lastLoginAt" >= sy.start))::int AS ssy
          FROM "User" u
          LEFT JOIN sy ON sy."schoolId" = u."schoolId"
          WHERE u."schoolId" IS NOT NULL AND u."deletedAt" IS NULL AND u."isActive" = true
            AND u."role" IN ('SCHOOL_HEAD', 'TEACHER')
            AND (u."role" <> 'TEACHER' OR COALESCE(u."approvalStatus"::text, 'APPROVED') = 'APPROVED')
          GROUP BY 1
        )
        SELECT s."id" AS school_id, s."district",
               COALESCE(acc.accounts, 0) AS accounts,
               COALESCE(acc.s7, 0) AS s7,
               COALESCE(acc.s30, 0) AS s30,
               COALESCE(acc.ssy, 0) AS ssy,
               COALESCE(popc.learners, 0) AS learners,
               COALESCE(popc.incomplete, 0) AS incomplete
        FROM "School" s
        LEFT JOIN acc ON acc."schoolId" = s."id"
        LEFT JOIN popc ON popc."schoolId" = s."id"
        WHERE s."deletedAt" IS NULL AND s."isActive" = true AND s."isDemo" = false
      `);
      return rows.map((r) => ({
        schoolId: r.school_id,
        district: r.district,
        accounts: Number(r.accounts),
        signedIn: { "7d": Number(r.s7), "30d": Number(r.s30), sy: Number(r.ssy) },
        learners: Number(r.learners),
        incomplete: Number(r.incomplete),
      }));
    },
    { keyParts: ["admin-school-activity-v1"], tags: [schoolsList, adminDashboard, adminAccounts], profile: "aggregate" }
  );
}

/** Live, non-demo schools, any status: the Schools page headline. */
export function countLiveSchools(): Promise<number> {
  return cachedQuery(
    () => prisma.school.count({ where: { deletedAt: null, isDemo: false } }),
    { keyParts: ["admin-live-schools-v1"], tags: [schoolsList], profile: "aggregate" }
  );
}

export type DistrictAdminActivity = {
  /** District Admin accounts, active or not (demo district admin left out). */
  total: number;
  active: number;
  /**
   * Active admins with something on their attention list: a school in their
   * districts with an open support request or flagged non-compliant at the
   * last daily compliance check.
   */
  withPendingTask: number;
  /** Districts with live schools and no active admin assigned. */
  districtsWithoutAdmin: number;
  /** Active admins, highest rating first (`rateDistrictAdmins`). */
  rated: RatedDistrictAdmin[];
};

/** The District Admins stat group (owner request 2026-11-27). */
export async function getDistrictAdminActivity(): Promise<DistrictAdminActivity> {
  const [summary, rows, computed] = await Promise.all([
    getDistrictAdminsSummary(),
    getSchoolActivityRows(),
    cachedQuery(
      async () => {
        const [admins, pending] = await Promise.all([
          prisma.user.findMany({
            where: { AND: [accountsWhere({ role: "DISTRICT_ADMIN" }), { isActive: true }] },
            select: { id: true, fullName: true, email: true, lastLoginAt: true, districtAssignments: { select: { district: true } } },
          }),
          prisma.school.findMany({
            where: {
              deletedAt: null,
              isDemo: false,
              district: { not: null },
              OR: [
                { supportTickets: { some: { status: { in: ["OPEN", "IN_PROGRESS"] } } } },
                { complianceState: { is: { status: "NON_COMPLIANT" } } },
              ],
            },
            select: { district: true },
            distinct: ["district"],
          }),
        ]);
        // Plain values only: the cache serialises its result.
        return {
          admins: admins.map((a) => ({
            id: a.id,
            name: a.fullName || a.email,
            districts: a.districtAssignments.map((d) => d.district),
            lastLoginAt: a.lastLoginAt?.toISOString() ?? null,
          })),
          pendingDistricts: pending.flatMap((p) => (p.district ? [p.district] : [])),
        };
      },
      { keyParts: ["admin-district-admin-activity-v1"], tags: [adminAccounts, schoolsList, supportInbox], profile: "aggregate" }
    ),
  ]);
  const pending = new Set(computed.pendingDistricts);
  const admins = computed.admins.map((a) => ({ ...a, lastLoginAt: a.lastLoginAt ? new Date(a.lastLoginAt) : null }));
  return {
    total: summary.total,
    active: summary.active,
    withPendingTask: admins.filter((a) => a.districts.some((d) => pending.has(d))).length,
    districtsWithoutAdmin: summary.districtsWithoutAdmin,
    rated: rateDistrictAdmins(admins, rows, new Date()),
  };
}
