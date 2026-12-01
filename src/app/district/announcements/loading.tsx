import { ListCardSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { ComposeCardSkeleton } from "@/components/district/district-skeletons";

export default function DistrictAnnouncementsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton compactHero>
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <ComposeCardSkeleton />
          <ListCardSkeleton items={4} className="rounded-lg" />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
