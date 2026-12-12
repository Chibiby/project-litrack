import { Suspense } from "react";
import { ListOrdered } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView } from "@/lib/school-head/view";
import { personName } from "@/lib/school-head/section-people";
import { SectionPage } from "@/components/school-head/section-frame";
import { SchoolSectionStatGroups } from "@/components/school-head/school-section-frame";
import {
  SubjectAssignmentClient,
  type SubjectGrade,
} from "@/components/school-head/subject-assignment-client";
import { EmptyState } from "@/components/dashboard/empty-state";
import { ListCardSkeleton } from "@/components/loading";
import { isAralVolunteerDesignation } from "@/lib/teachers/scope";
import { isKinderGradeType } from "@/lib/terms/kinder-competencies";
import { isAssignableSubject, llcFeedbackKey } from "@/lib/terms/llc";
import { TERM_PERIODS } from "@/lib/terms/windows";
import { countTermGrades, loadLlcFeedback, loadLlcReports, loadLlcYear } from "@/lib/terms/llc-load";
import { orderSheetSubjects } from "@/lib/terms/subjects";
import { getSheetSubjects } from "@/lib/terms/subjects-db";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ schoolId?: string }>;
}

async function SubjectAssignmentBody({
  schoolId,
  readOnly,
}: {
  schoolId: string;
  readOnly: boolean;
}) {
  const [gradeRows, teacherRows, assignmentRows, year] = await Promise.all([
    // FLOATING holds no End of Terms sheet, so it has no subjects to list.
    prisma.gradeLevel.findMany({
      where: { schoolId, deletedAt: null, type: { not: "FLOATING" } },
      orderBy: { type: "asc" },
      select: {
        id: true,
        type: true,
        sections: {
          where: { deletedAt: null },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            _count: { select: { learners: { where: { deletedAt: null, archivedAt: null } } } },
          },
        },
        termSubjects: { select: { id: true, name: true, position: true, deletedAt: true } },
      },
    }),
    // Same filter `assignSubjectTeacher` applies, so the picker never offers
    // a teacher the action would refuse.
    prisma.user.findMany({
      where: {
        schoolId,
        role: "TEACHER",
        approvalStatus: "APPROVED",
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        teacherProfile: { select: { designation: true } },
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    prisma.subjectAssignment.findMany({
      where: { schoolId },
      select: {
        termSubjectId: true,
        teacher: { select: { id: true, firstName: true, lastName: true } },
      },
    }),
    loadLlcYear(schoolId),
  ]);

  if (gradeRows.length === 0) {
    return (
      <EmptyState
        icon={ListOrdered}
        title="No grades yet"
        description="Add a section in Grade and Section first, then come back to assign its subjects."
      />
    );
  }

  const teacherBySubject = new Map(assignmentRows.map((a) => [a.termSubjectId, a.teacher]));
  const withSubjects = await Promise.all(
    gradeRows.map(async (g) => {
      const locked = isKinderGradeType(g.type);
      if (locked) return { ...g, locked, subjects: [] };
      // A grade whose sheet was never opened has no rows yet; this seeds its defaults.
      const subjects =
        g.termSubjects.length === 0
          ? await getSheetSubjects(prisma, { schoolId, gradeLevelId: g.id })
          : orderSheetSubjects(g.termSubjects);
      return { ...g, locked, subjects };
    })
  );
  const scope = {
    schoolId,
    schoolYearId: year?.id ?? "",
    termSubjectIds: year
      ? withSubjects.flatMap((g) =>
          g.subjects.filter((s) => isAssignableSubject(g.type, s.name)).map((s) => s.id)
        )
      : [],
  };
  const [llc, graded, feedback] = await Promise.all([
    loadLlcReports(scope),
    countTermGrades(scope),
    loadLlcFeedback(scope),
  ]);

  const grades: SubjectGrade[] = withSubjects.map((g) => ({
    type: g.type,
    locked: g.locked,
    sections: g.sections.map((s) => ({
      id: s.id,
      name: s.name,
      learnerCount: s._count.learners,
    })),
    subjects: g.subjects.map((s) => {
      const teacher = teacherBySubject.get(s.id);
      return {
        id: s.id,
        name: s.name,
        locked: !isAssignableSubject(g.type, s.name),
        teacher: teacher ? { id: teacher.id, name: personName(teacher) } : null,
        llc: llc.get(s.id) ?? {},
        feedback: Object.fromEntries(
          TERM_PERIODS.flatMap((t) => {
            const v = feedback[llcFeedbackKey(s.id, t)];
            return v ? [[t, v]] : [];
          })
        ),
        graded: graded.get(s.id) ?? {},
      };
    }),
  }));

  return (
    <SubjectAssignmentClient
      grades={grades}
      terms={year?.terms ?? []}
      teacherOptions={teacherRows
        .filter((t) => !isAralVolunteerDesignation(t.teacherProfile?.designation))
        .map((t) => ({ id: t.id, name: personName(t) }))}
      readOnly={readOnly}
    />
  );
}

export default async function SubjectAssignmentPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const { view } = await resolveSchoolHeadView(sp.schoolId, SCHOOL_HEAD_ROUTES.subjectAssignment);

  return (
    <SectionPage view={view} superAdminTop={<SchoolSectionStatGroups schoolId={view.schoolId} />}>
      <Suspense fallback={<ListCardSkeleton grid items={10} />}>
        <SubjectAssignmentBody schoolId={view.schoolId} readOnly={view.isSuperAdminView} />
      </Suspense>
    </SectionPage>
  );
}
