import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";

/** Content-slot skeleton: the hero, the School Heads stat group, then the list beside its preview panel. */
export default function DistrictSchoolHeadsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <ManagementListSkeleton tabs={0} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
