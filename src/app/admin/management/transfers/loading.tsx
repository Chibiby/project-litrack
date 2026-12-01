import { TransferBoardSkeleton } from "@/components/transfers/transfer-board-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";

/** Content-slot skeleton: the banded hero, then the school picker and transfer list. RoleShell stays mounted. */
export default function AdminTransfersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-6">
          <TransferBoardSkeleton picker />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}