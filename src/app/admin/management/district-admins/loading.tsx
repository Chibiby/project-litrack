import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";

/** Content-slot skeleton: the hero, the stat group, then the list beside its preview. No tab strip, unlike Teachers. */
export default function Loading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <ManagementListSkeleton rows={10} columns={4} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
