import { MetricsGridSkeleton, TableSectionSkeleton } from "@/legacy/components/loading";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";

/** Content-slot skeleton: the banded hero, the six figure cards, then the learner directory. */
export default function SchoolHeadLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-6">
          <MetricsGridSkeleton className="mb-0" count={6} />
          <TableSectionSkeleton rows={10} columns={5} />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
