import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function DistrictSummaryLoading() {
  return (
    <RouteLoadingOverlay>
      <PageSlide side="parent">
        <SchoolHeadPageSkeleton hero>
          <div
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3"
            aria-hidden
          >
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-lg" />
            ))}
          </div>
        </SchoolHeadPageSkeleton>
      </PageSlide>
    </RouteLoadingOverlay>
  );
}
