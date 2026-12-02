import "server-only";
import { prisma } from "@/lib/prisma";
import { buildSchoolStats, type SchoolStats } from "@/lib/school-head/school-stats";

/** The School section's stat figures for one school. Every query is scoped by `schoolId`. */
export async function getSchoolSectionStats(schoolId: string): Promise<SchoolStats> {
  const [grades, sections, learnerRows] = await Promise.all([
    prisma.gradeLevel.findMany({
      where: { schoolId, deletedAt: null },
      select: { id: true, type: true },
    }),
    prisma.section.findMany({
      where: { schoolId, deletedAt: null, gradeLevel: { deletedAt: null } },
      select: { id: true, name: true, gradeLevelId: true, adviserId: true },
      orderBy: { name: "asc" },
    }),
    prisma.learner.groupBy({
      by: ["sectionId"],
      where: { schoolId, deletedAt: null, archivedAt: null },
      _count: { _all: true },
    }),
  ]);
  return buildSchoolStats({
    grades,
    sections,
    learnersBySection: learnerRows.map((r) => ({ sectionId: r.sectionId, count: r._count._all })),
  });
}
