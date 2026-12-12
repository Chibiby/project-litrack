import "server-only";
import { prisma } from "@/lib/prisma";
import { getActiveSchoolYear } from "@/lib/cache/school-year";
import { formatLocalDateKey, parseLocalDateKey, schoolToday } from "@/lib/date-keys";
import { llcEntryKey, llcKey, readLlcItems, type LlcEntryView } from "@/lib/terms/llc";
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

/**
 * Filed LLC entries of these subjects, keyed by `llcEntryKey(subject, term)`.
 * A row with no percent items (saved before 3.8.0) is not a filed entry.
 */
export async function loadLlcEntries(
  scope: SubjectScope
): Promise<Record<string, LlcEntryView>> {
  const out: Record<string, LlcEntryView> = {};
  if (scope.termSubjectIds.length === 0) return out;
  const rows = await prisma.llcFeedback.findMany({
    where: {
      schoolId: scope.schoolId,
      schoolYearId: scope.schoolYearId,
      termSubjectId: { in: scope.termSubjectIds },
    },
    select: {
      termSubjectId: true,
      term: true,
      items: true,
      hardest: true,
      practices: true,
      updatedAt: true,
      submittedBy: { select: { firstName: true, lastName: true } },
    },
  });
  for (const r of rows) {
    const items = readLlcItems(r.items);
    if (!items) continue;
    out[llcEntryKey(r.termSubjectId, r.term)] = {
      items,
      hardest: r.hardest,
      practices: r.practices,
      submittedBy: r.submittedBy ? `${r.submittedBy.firstName} ${r.submittedBy.lastName}` : null,
      submittedAt: r.updatedAt.toISOString(),
    };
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
