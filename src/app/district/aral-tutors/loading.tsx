import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import {
  AralTeachersBodySkeleton,
  AralTeachersCardsSkeleton,
} from "@/components/admin/management/aral-teachers-skeleton";

/** Content-slot skeleton: the banded hero, the three summary cards, the search card, then the tutor list. RoleShell stays mounted. */
export default function DistrictAralTutorsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-6">
          <AralTeachersCardsSkeleton />
          <AralTeachersBodySkeleton />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
