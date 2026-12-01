import { Suspense } from "react";
import { UserCheck, Users } from "lucide-react";
import { prismaFresh } from "@/lib/prisma";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView, type SchoolHeadView } from "@/lib/school-head/view";
import {
  TEACHER_ROSTER_STATE,
  managedTeacherSelect,
  teacherRosterScope,
  teacherTabCounts,
  toManagedRow,
} from "@/lib/teachers/roster";
import { TeachersListFrame, teacherTabsStrip } from "@/components/school-head/teachers-list-frame";
import {
  SchoolHeadPage,
  schoolHeadHref,
} from "@/components/school-head/school-head-page";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import {
  TEACHER_TABS,
  type TeacherTabCounts,
} from "@/components/school-head/workspace-tabs";
import {
  TeachersInactiveTable,
  type ActiveTeacherRow,
} from "@/components/teachers-active-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { TableSectionSkeleton } from "@/components/loading";
import { SchoolHeadTeachersStatGroup } from "@/components/school-head/teachers-stat-group";

export const dynamic = "force-dynamic";

interface InactiveTeachersPageProps {
  searchParams: Promise<{ schoolId?: string }>;
}

async function InactiveTeachersBody({
  view,
  counts,
}: {
  view: SchoolHeadView;
  counts: TeacherTabCounts;
}) {
  const inactiveTeachers = await prismaFresh.user.findMany({
    where: {
      ...teacherRosterScope(view.schoolId),
      ...TEACHER_ROSTER_STATE.inactive,
    },
    select: managedTeacherSelect,
    orderBy: { createdAt: "desc" },
  });

  const inactiveRows: ActiveTeacherRow[] = inactiveTeachers.map(toManagedRow);

  if (inactiveRows.length === 0) {
    return (
      <TeachersListFrame view={view} counts={counts} active={TEACHER_TABS.inactive}>
        <div className="px-4 pb-4">
          <EmptyState
            title="No inactive teachers"
            description="Every approved teacher can currently sign in. Deactivate one from the All teachers tab to pause their access."
            icon={UserCheck}
            actionHref={schoolHeadHref(view, SCHOOL_HEAD_ROUTES.teachers)}
            actionLabel="View active teachers"
          />
        </div>
      </TeachersListFrame>
    );
  }

  // The table shows each teacher's learner counts, which is the point of this
  // panel: deactivating does not hand their learners to anyone else.
  return (
    <TeachersInactiveTable
      rows={inactiveRows}
      readOnly={view.isSuperAdminView}
      tabs={teacherTabsStrip(view, counts, TEACHER_TABS.inactive)}
    />
  );
}

export default async function InactiveTeachersPage({
  searchParams,
}: InactiveTeachersPageProps) {
  const params = await searchParams;
  const { view } = await resolveSchoolHeadView(
    params.schoolId,
    SCHOOL_HEAD_ROUTES.teachersInactive
  );

  const counts = await teacherTabCounts(view.schoolId);

  return (
    <SchoolHeadPage
      title="Teachers"
      view={view}
      callout={<SchoolHeadTeachersStatGroup view={view} />}
      hero={
        <SchoolHeadHero
          eyebrow="Staff"
          eyebrowIcon={Users}
          title="Teachers"
          subtitle="Teachers who cannot sign in."
        />
      }
    >
      <Suspense
        fallback={
          <TeachersListFrame view={view} counts={counts} active={TEACHER_TABS.inactive}>
            <TableSectionSkeleton rows={4} columns={7} showToolbar={false} />
          </TeachersListFrame>
        }
      >
        <InactiveTeachersBody view={view} counts={counts} />
      </Suspense>
    </SchoolHeadPage>
  );
}
