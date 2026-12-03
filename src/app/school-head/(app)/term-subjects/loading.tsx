import { TableSectionSkeleton } from "@/legacy/components/loading";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";

export default function Loading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton>
        <TableSectionSkeleton rows={6} columns={3} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
