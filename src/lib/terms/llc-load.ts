import "server-only";
import { prisma } from "@/lib/prisma";
import { getActiveSchoolYear } from "@/lib/cache/school-year";
import { formatLocalDateKey, parseLocalDateKey, schoolToday } from "@/lib/date-keys";
import { llcKey, readLlcItems, type LlcReportView } from "@/lib/terms/llc";
import { getTermWindows, type TermPeriodValue } from "@/lib/terms/windows";

export type LlcTerm = { term: TermPeriodValue; label: string; started: boolean };

/** The school's active year with its three terms, or null when none is active. */
export async function loadLlcYear(
  schoolId: string
): Promise<{ id: string; terms: LlcTerm[] } | null> {
  const year = await getActiveSchoolYear(schoolId);
  if (!year) return null;
  const today = formatLocalDateKey(schoolToday());
  return {
    id: year.id,
    terms: getTermWindows(parseLocalDateKey(year.startDateKey), year.overrides).map((w) => ({
      term: w.term,
      label: w.label,
      started: today >= w.startKey,
    })),
  };
}

type SubjectScope = { schoolId: string; schoolYearId: string; termSubjectIds: string[] };

/** Filed LLC reports of these subjects: subject id, then `llcKey(section, term)`. */
export async function loadLlcReports(
  scope: SubjectScope
): Promise<Map<string, Record<string, LlcReportView>>> {
  const out = new Map<string, Record<string, LlcReportView>>();
  if (scope.termSubjectIds.length === 0) return out;
  const rows = await prisma.llcReport.findMany({
    where: {
      schoolId: scope.schoolId,
      schoolYearId: scope.schoolYearId,
      termSubjectId: { in: scope.termSubjectIds },
    },
    select: {
      termSubjectId: true,
      sectionId: true,
      term: true,
      tested: true,
      items: true,
      updatedAt: true,
      submittedBy: { select: { firstName: true, lastName: true } },
    },
  });
  for (const r of rows) {
    const bySubject = out.get(r.termSubjectId) ?? {};
    bySubject[llcKey(r.sectionId, r.term)] = {
      tested: r.tested,
      items: readLlcItems(r.items),
      submittedBy: r.submittedBy ? `${r.submittedBy.firstName} ${r.submittedBy.lastName}` : null,
      submittedAt: r.updatedAt.toISOString(),
    };
    out.set(r.termSubjectId, bySubject);
  }
  return out;
}

/** Learners with an End of Terms grade: subject id, then `llcKey(section, term)`. */
export async function countTermGrades(
  scope: SubjectScope
): Promise<Map<string, Record<string, number>>> {
  const out = new Map<string, Record<string, number>>();
  if (scope.termSubjectIds.length === 0) return out;
  const rows = await prisma.$queryRaw<
    { termSubjectId: string; sectionId: string; term: string; n: number }[]
  >`
    SELECT tg."termSubjectId", l."sectionId", tg."term"::text AS "term", COUNT(*)::int AS n
    FROM "TermGrade" tg
    JOIN "Learner" l ON l."id" = tg."learnerId"
    WHERE tg."schoolYearId" = ${scope.schoolYearId}
      AND tg."termSubjectId" = ANY(${scope.termSubjectIds})
      AND l."schoolId" = ${scope.schoolId}
      AND l."sectionId" IS NOT NULL
      AND l."deletedAt" IS NULL
      AND l."archivedAt" IS NULL
    GROUP BY 1, 2, 3`;
  for (const r of rows) {
    const bySubject = out.get(r.termSubjectId) ?? {};
    bySubject[llcKey(r.sectionId, r.term)] = r.n;
    out.set(r.termSubjectId, bySubject);
  }
  return out;
}
