import { AralLearnersSkeleton } from "@/components/school-head/aral-learners-skeleton";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/**
 * Content-slot skeleton for the ARAL designation list. Sidebar stays mounted in
 * RoleShell; column count matches the five-column table. `hero` matches the
 * page's banded `SchoolHeadHero` first paint.
 */
export default function SchoolHeadAralLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton heroStats={3}>
        <AralLearnersSkeleton />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
