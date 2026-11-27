import { Suspense } from "react";
import { getSchoolTeachersSummary, type TeachersSummary } from "@/lib/admin/management";
import type { SchoolHeadView } from "@/lib/school-head/view";
import { StatGroupSkeleton, SummaryUnavailable, TeachersSummaryCards } from "@/components/admin/management/summary-cards";

async function TeachersGroup({ view }: { view: SchoolHeadView }) {
  let summary: TeachersSummary;
  try {
    summary = await getSchoolTeachersSummary(view.schoolId);
  } catch (err) {
    console.error("[SchoolHeadTeachers] failed to load summary:", err);
    return <SummaryUnavailable what="teacher" />;
  }
  return <TeachersSummaryCards summary={summary} scope={view.schoolName ?? "Your school"} />;
}

/**
 * The division Teachers page's stat group for this school only, above the
 * Teachers tabs on every one of their routes. It covers the whole school, so
 * it reads the same whichever tab is open; it streams in on its own.
 */
export function SchoolHeadTeachersStatGroup({ view }: { view: SchoolHeadView }) {
  return (
    <Suspense fallback={<StatGroupSkeleton variant="teachers" />}>
      <TeachersGroup view={view} />
    </Suspense>
  );
}
