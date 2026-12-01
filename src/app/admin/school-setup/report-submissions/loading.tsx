import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { SubmissionsConsoleSkeleton } from "@/components/admin/submissions-console-skeleton";

/** Content-slot skeleton: the banded hero, then the submission windows, lock cards and revision access. RoleShell stays mounted. */
export default function AdminSubmissionsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <SubmissionsConsoleSkeleton />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
