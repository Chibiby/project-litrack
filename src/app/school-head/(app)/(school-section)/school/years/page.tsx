import { CalendarRange } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView } from "@/lib/school-head/view";
import { SectionPage } from "@/components/school-head/section-frame";
import { SchoolSectionStatGroups } from "@/components/school-head/school-section-frame";
import { Callout } from "@/components/ui/callout";
import { Surface, SurfaceBody, SurfaceHeader } from "@/components/ui/surface";
import { EmptyState } from "@/components/dashboard/empty-state";
import {
  SchoolYearsList,
  type SchoolYearListItem,
} from "@/components/school-head/school-year-forms";
import { toMonthKey } from "@/lib/school-year/months";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ schoolId?: string }>;
}

export default async function SchoolYearsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const { view } = await resolveSchoolHeadView(
    params.schoolId,
    SCHOOL_HEAD_ROUTES.schoolYears
  );

  const years = await prisma.schoolYear.findMany({
    where: { schoolId: view.schoolId },
    orderBy: { startDate: "desc" },
    // Counts decide two things per row: whether the edit dialog warns that
    // changing dates will not move existing records, and whether removal is
    // offered at all. Cheap here (one grouped count per year) versus a second
    // round trip from the client once the dialog is already open.
    select: {
      id: true,
      label: true,
      startDate: true,
      endDate: true,
      isActive: true,
      _count: { select: { enrollments: true, termGrades: true } },
    },
  });

  const items: SchoolYearListItem[] = years.map((y) => ({
    id: y.id,
    label: y.label,
    startMonth: toMonthKey(y.startDate),
    endMonth: y.endDate ? toMonthKey(y.endDate) : null,
    isActive: y.isActive,
    enrollmentCount: y._count.enrollments,
    termGradeCount: y._count.termGrades,
  }));

  const active = items.find((y) => y.isActive);

  return (
    <SectionPage view={view} superAdminTop={<SchoolSectionStatGroups schoolId={view.schoolId} />}>
      {active ? null : (
        <Callout title="No active school year">
          New learners will be created without an enrollment record until the
          Division Admin makes a year active.
        </Callout>
      )}
      <Surface as="section">
        <SurfaceHeader>
          <h2 className="text-base font-semibold">Years</h2>
        </SurfaceHeader>
        <SurfaceBody>
          {items.length === 0 ? (
            <EmptyState
              title="No school years yet"
              description="The Division Admin adds school years for every school."
              icon={CalendarRange}
            />
          ) : (
            <SchoolYearsList
              years={items}
              canSetMonths
              canManage={view.isSuperAdminView}
            />
          )}
        </SurfaceBody>
      </Surface>

    </SectionPage>
  );
}
