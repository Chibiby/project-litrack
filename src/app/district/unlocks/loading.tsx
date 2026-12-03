import { ListCardSkeleton } from "@/legacy/components/loading";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";

export default function DistrictUnlocksLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <ListCardSkeleton items={5} className="max-w-5xl rounded-lg" />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
