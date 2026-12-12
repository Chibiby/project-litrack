import { redirect } from "next/navigation";
import { ListOrdered } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { AppShell } from "@/components/app-shell";
import { AralPageHero } from "@/components/aral/aral-page-hero";
import { EmptyState } from "@/components/dashboard";
import { LlcReportsClient } from "@/components/terms/llc-reports-client";
import { Surface } from "@/components/ui/surface";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { getSchoolYearGate } from "@/lib/school-year/gate";
import { isAssignableSubject, llcFeedbackKey } from "@/lib/terms/llc";
import { loadLlcFeedback, loadLlcReports, loadLlcYear } from "@/lib/terms/llc-load";
import { TERM_PERIODS } from "@/lib/terms/windows";

export const dynamic = "force-dynamic";

const TITLE = "LLC Report";
const SUBTITLE = "Least Learned Competencies of the subjects you handle, every term.";

/** LLC reports of the subjects the School Head assigned to this teacher. */
export default async function TeacherLlcPage() {
  const user = await requireUser("TEACHER");
  // A Super Admin reads these on the school's Subject Assignment tab.
  if (user.role === "SUPER_ADMIN") redirect("/admin");
  if (!user.profileCompleted) redirect("/teacher/profiling");
  const schoolId = user.schoolId;
  if (!schoolId) redirect("/login");

  const [assignments, year, gate] = await Promise.all([
    prisma.subjectAssignment.findMany({
      where: {
        teacherId: user.id,
        schoolId,
        termSubject: { deletedAt: null, gradeLevel: { deletedAt: null } },
      },
      orderBy: [
        { termSubject: { gradeLevel: { type: "asc" } } },
        { termSubject: { position: "asc" } },
      ],
      select: {
        termSubject: {
          select: {
            id: true,
            name: true,
            gradeLevel: {
              select: {
                type: true,
                sections: {
                  where: { deletedAt: null },
                  orderBy: { name: "asc" },
                  select: {
                    id: true,
                    name: true,
                    _count: {
                      select: { learners: { where: { deletedAt: null, archivedAt: null } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
    loadLlcYear(schoolId),
    getSchoolYearGate(schoolId),
  ]);
  const subjects = assignments
    .map((a) => a.termSubject)
    .filter((s) => isAssignableSubject(s.gradeLevel.type, s.name));
  const scope = {
    schoolId,
    schoolYearId: year?.id ?? "",
    termSubjectIds: year ? subjects.map((s) => s.id) : [],
  };
  const [reports, feedback] = await Promise.all([loadLlcReports(scope), loadLlcFeedback(scope)]);

  return (
    <AppShell
      framed
      hideTitle
      title={TITLE}
      subtitle={SUBTITLE}
      role={user.role}
      userName={user.fullName || `${user.firstName} ${user.lastName}`}
    >
      <AralPageHero title={TITLE} subtitle={SUBTITLE} />
      <div className="mt-4">
        {subjects.length === 0 || !year ? (
          <Surface as="section" className="rounded-2xl p-4">
            <EmptyState
              icon={ListOrdered}
              title={subjects.length === 0 ? "No subject assigned yet" : "No active school year yet"}
              description={
                subjects.length === 0
                  ? "Your School Head assigns subjects to teachers."
                  : "Ask your School Head to set one, then come back."
              }
            />
          </Surface>
        ) : (
          <LlcReportsClient
            terms={year.terms}
            canEdit={gate.open}
            subjects={subjects.map((s) => ({
              id: s.id,
              name: s.name,
              gradeType: s.gradeLevel.type,
              gradeLabel: GRADE_LEVEL_LABELS[s.gradeLevel.type],
              sections: s.gradeLevel.sections.map((sec) => ({
                id: sec.id,
                name: sec.name,
                learnerCount: sec._count.learners,
              })),
              reports: reports.get(s.id) ?? {},
              feedback: Object.fromEntries(
                TERM_PERIODS.flatMap((t) => {
                  const f = feedback[llcFeedbackKey(s.id, t)];
                  return f ? [[t, f]] : [];
                })
              ),
            }))}
          />
        )}
      </div>
    </AppShell>
  );
}
