import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { DistrictSchoolsSkeleton } from "@/components/district/district-schools-skeleton";

/** Content-slot skeleton: the compact hero, then the schools list card. */
export default function DistrictSchoolsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton compactHero>
        <DistrictSchoolsSkeleton />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
