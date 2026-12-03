import { TableSectionSkeleton } from "@/legacy/components/loading";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";

export default function DistrictIpLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <TableSectionSkeleton rows={8} columns={5} className="rounded-lg" />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
