import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";

/** Content-slot skeleton: the hero, the teachers stat group, then the tabbed list beside its preview panel. */
export default function DistrictTeachersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <ManagementListSkeleton tabs={4} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
