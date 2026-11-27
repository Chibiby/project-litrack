import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";

/** Content-slot skeleton: the banded hero, the stat group, then the learner list. */
export default function SchoolHeadLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-6">
          <StatGroupSkeleton variant="learners" />
          <TableSectionSkeleton rows={10} columns={5} />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
