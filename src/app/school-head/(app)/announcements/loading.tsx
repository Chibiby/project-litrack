import { ListCardSkeleton } from "@/components/loading";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

/**
 * Content-slot skeleton for announcements: the "Post an announcement" form
 * (Title, Body, Publish) beside the published list, in the page's own
 * two-column grid. The sidebar stays mounted in RoleShell.
 */
export default function Loading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="grid gap-6 lg:grid-cols-2">
          <Surface aria-hidden>
            <div className="border-b border-border/60 px-5 py-4">
              <Skeleton className="h-[18px] w-44" />
            </div>
            <div className="space-y-4 p-5">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-10" />
                <Skeleton className="h-11 w-full lg:h-9" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-10" />
                <Skeleton className="h-[6.5rem] w-full" />
              </div>
              <Skeleton className="h-11 w-24 lg:h-9" />
            </div>
          </Surface>
          <ListCardSkeleton items={4} />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
