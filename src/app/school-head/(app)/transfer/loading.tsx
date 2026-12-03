import { TableSectionSkeleton } from "@/legacy/components/loading";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";

/** Content-slot skeleton: the banded hero, then the transfer list. */
export default function SchoolHeadTransferLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <TableSectionSkeleton rows={8} columns={4} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
