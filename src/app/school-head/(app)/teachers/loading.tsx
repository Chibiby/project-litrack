import { TableSectionSkeleton } from "@/legacy/components/loading";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";
import { TEACHER_TABS } from "@/legacy/components/school-head/workspace-tabs";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";

/**
 * Content-slot skeleton for the whole teachers workspace.
 *
 * There is no `layout.tsx` under `teachers/`, so this boundary also covers the
 * pending, inactive and declined segments — which is what we want, because all
 * four panels are one table under the same tab bar. Only the row count differs
 * between them, and guessing it per tab would be a lie either way.
 */
export default function SchoolHeadTeachersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton tabs={Object.keys(TEACHER_TABS).length} hero>
        <TableSectionSkeleton rows={6} columns={7} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
