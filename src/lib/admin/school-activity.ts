import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cachedQuery } from "@/lib/cache/unstable";
import { adminAccounts, adminDashboard, schoolsList } from "@/lib/cache/tags";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { languagesForGrade } from "@/lib/reading/policy";
import { populationCte, runSummaryQuery } from "@/lib/summary/queries/population";
import type { SchoolActivityRow } from "@/lib/admin/school-activity-shape";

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
