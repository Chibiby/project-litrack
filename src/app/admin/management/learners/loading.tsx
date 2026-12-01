import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";
import { PageSlide } from "@/components/ui/page-slide";

/** Content-slot skeleton in the loaded page's shape: the hero, the learners stat group, then the tabbed list beside its preview panel. RoleShell stays mounted. */
export default function AdminLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <PageSlide side="parent">
        <SchoolHeadPageSkeleton hero>
          <ManagementListSkeleton variant="learners" tabs={4} />
        </SchoolHeadPageSkeleton>
      </PageSlide>
    </RouteLoadingOverlay>
  );
}
