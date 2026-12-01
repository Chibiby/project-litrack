import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";

export default function DistrictSupportLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton compactHero>
        <TableSectionSkeleton rows={6} columns={3} className="rounded-lg" />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
