import { TableSectionSkeleton } from "@/legacy/components/loading";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";

export default function DistrictTransfersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <TableSectionSkeleton rows={6} columns={3} className="max-w-2xl rounded-lg" />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
