import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { PageSlide } from "@/components/ui/page-slide";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";

/** Content-slot skeleton: the banded hero, the stat group, then the schools list beside its preview. RoleShell stays mounted. */
export default function DistrictSchoolsLoading() {
  return (
    <RouteLoadingOverlay>
      <PageSlide side="parent">
        <SchoolHeadPageSkeleton hero>
          <ManagementListSkeleton rows={10} columns={5} />
        </SchoolHeadPageSkeleton>
      </PageSlide>
    </RouteLoadingOverlay>
  );
}
