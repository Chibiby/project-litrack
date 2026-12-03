import { MetricsGridSkeleton, TableSectionSkeleton } from "@/legacy/components/loading";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";

/** Content-slot skeleton: the banded hero, the three figure cards, then the filtered five-column ARAL tutor table. */
export default function SchoolHeadAralTeachersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-6">
          <MetricsGridSkeleton className="mb-0" count={3} />
          <TableSectionSkeleton rows={8} columns={5} />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
