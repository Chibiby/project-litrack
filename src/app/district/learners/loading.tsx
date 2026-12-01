import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";

/** Content-slot skeleton: the hero, the learners stat group, then the tabbed list beside its preview panel. */
export default function DistrictLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <ManagementListSkeleton variant="learners" tabs={4} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
