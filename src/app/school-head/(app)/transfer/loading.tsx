import { TransferBoardSkeleton } from "@/components/transfers/transfer-board-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";

/** Content-slot skeleton: the banded hero, then the transfer board: totals and list beside the history panel. */
export default function SchoolHeadTransferLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <TransferBoardSkeleton />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
