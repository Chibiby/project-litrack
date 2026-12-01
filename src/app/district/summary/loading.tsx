import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { SummaryFacetIndexSkeleton } from "@/components/summary/summary-facet-index";

/** Content-slot skeleton: the banded hero, then one card per summary in the index grid. */
export default function DistrictSummaryLoading() {
  return (
    <RouteLoadingOverlay>
      <PageSlide side="parent">
        <SchoolHeadPageSkeleton hero>
          <SummaryFacetIndexSkeleton />
        </SchoolHeadPageSkeleton>
      </PageSlide>
    </RouteLoadingOverlay>
  );
}
