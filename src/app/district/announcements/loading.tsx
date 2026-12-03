import { ListCardSkeleton } from "@/legacy/components/loading";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";

export default function DistrictAnnouncementsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          <ListCardSkeleton items={4} className="rounded-lg" />
          <ListCardSkeleton items={4} className="rounded-lg" />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
