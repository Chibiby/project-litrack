import { ListLayoutSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";

/** Content-slot skeleton: the banded hero, the stat group, then the learner list beside its Preview panel. */
export default function SchoolHeadLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-6">
          <StatGroupSkeleton variant="learners" />
          <ListLayoutSkeleton tabs={4} rows={10} columns={4} />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
