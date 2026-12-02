import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";
import { AralTutorsCard } from "@/components/school-head/aral-program/aral-tutors-card";
import { AralTutorsSkeleton } from "@/components/school-head/aral-program/aral-tutors-skeleton";

/**
 * ARAL program while it loads: the banded hero, the two stat groups, then the
 * tutor card with its list-beside-a-preview skeleton.
 */
export default function SchoolHeadAralLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-4">
          <StatGroupSkeleton variant="teachers" />
          <AralTutorsCard>
            <AralTutorsSkeleton />
          </AralTutorsCard>
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
