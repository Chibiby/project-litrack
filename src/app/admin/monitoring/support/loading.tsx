import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { SupportHubSkeleton } from "@/components/admin/support-hub-skeleton";

/** Content-slot skeleton: the banded hero, then the support hub's tabs and chat browser. RoleShell stays mounted. */
export default function AdminSupportLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <SupportHubSkeleton />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
