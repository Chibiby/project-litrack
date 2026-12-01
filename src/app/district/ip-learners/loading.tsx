import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import {
  IpLearnersBreakdownsSkeleton,
  IpLearnersCardsSkeleton,
  IpLearnersListSkeleton,
  IpLearnersPlacesSkeleton,
} from "@/components/admin/management/ip-learners-skeleton";

/** Content-slot skeleton: the hero, the six cards, the breakdowns, the schools table, then the learner list. */
export default function DistrictIpLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        {/* The page wraps its hero in mb-6, 8px more than the skeleton hero's mb-4. */}
        <div className="space-y-6 pt-2">
          <IpLearnersCardsSkeleton />
          <IpLearnersBreakdownsSkeleton height="h-[22.0625rem]" />
          <IpLearnersPlacesSkeleton schoolsOnly />
          <IpLearnersListSkeleton />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
