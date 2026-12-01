import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";

/** Content-slot skeleton in the loaded page's shape: the hero, the stat group, then the teacher list beside its profile panel. RoleShell stays mounted. */
export default function AdminTeachersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <ManagementListSkeleton tabs={4} rows={10} columns={4} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
