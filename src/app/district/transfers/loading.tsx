import { TransferBoardSkeleton } from "@/components/transfers/transfer-board-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";

export default function DistrictTransfersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <TransferBoardSkeleton picker />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
