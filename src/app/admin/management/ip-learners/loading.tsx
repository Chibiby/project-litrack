import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import {
  IpLearnersBreakdownsSkeleton,
  IpLearnersCardsSkeleton,
  IpLearnersListSkeleton,
  IpLearnersPlacesSkeleton,
} from "@/components/admin/management/ip-learners-skeleton";

/** Content-slot skeleton: the hero, the six cards, the breakdowns, the place tables, then the learner list. */
export default function AdminIpLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-6">
          <IpLearnersCardsSkeleton />
          <IpLearnersBreakdownsSkeleton />
          <IpLearnersPlacesSkeleton />
          <IpLearnersListSkeleton />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
