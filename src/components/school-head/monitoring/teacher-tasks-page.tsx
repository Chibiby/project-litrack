import { Suspense } from "react";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView, type SchoolHeadView } from "@/lib/school-head/view";
import { getTeacherTaskSummary } from "@/lib/teacher-tasks/queries";
import type { TeacherTaskSummary } from "@/lib/teacher-tasks/types";
import { aralTeacherSummary } from "@/lib/monitoring/counts";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { SectionPage } from "@/components/school-head/section-frame";
import { ComplianceStatGroups } from "@/components/school-head/monitoring/compliance-frame";
import { TeacherTasksBoard } from "@/components/school-head/teacher-tasks/teacher-tasks-board";
import { MetricsGridSkeleton, TableSectionSkeleton } from "@/components/loading";

type Scope = "ALL" | "ARAL";

const ROUTE: Record<Scope, string> = {
  ALL: SCHOOL_HEAD_ROUTES.monitoringNonCompliance,
  ARAL: SCHOOL_HEAD_ROUTES.monitoringAral,
};

async function Body({ view, scope }: { view: SchoolHeadView; scope: Scope }) {
  const todayKey = formatLocalDateKey(schoolToday());
  let summary: TeacherTaskSummary;
  try {
    const all = await getTeacherTaskSummary(view.schoolId, todayKey);
    summary = scope === "ARAL" ? aralTeacherSummary(all) : all;
  } catch (err) {
    console.error(`[Monitoring ${scope}] failed to load summary:`, err);
    return (
      <p className="text-sm text-destructive">
        Could not load the list right now. The database may be unavailable. Reload the page to try again.
      </p>
    );
  }
  return (
    <TeacherTasksBoard
      summary={summary}
      readOnly={view.isSuperAdminView}
      schoolId={view.schoolId}
      scope={scope}
    />
  );
}

/**
 * Shared page body for the Compliance tabs Non-compliance and ARAL Monitoring.
 * The hero, stat groups and tabs live in the Compliance layout.
 */
export async function TeacherTasksMonitoringPage({
  scope,
  schoolIdParam,
}: {
  scope: Scope;
  schoolIdParam: string | undefined;
}) {
  const { view } = await resolveSchoolHeadView(schoolIdParam, ROUTE[scope]);
  return (
    <SectionPage view={view} superAdminTop={<ComplianceStatGroups schoolId={view.schoolId} />}>
      <Suspense
        fallback={
          <div className="space-y-4">
            <MetricsGridSkeleton className="mb-0" count={scope === "ARAL" ? 4 : 6} />
            <TableSectionSkeleton rows={8} columns={scope === "ARAL" ? 5 : 7} />
          </div>
        }
      >
        <Body view={view} scope={scope} />
      </Suspense>
    </SectionPage>
  );
}
