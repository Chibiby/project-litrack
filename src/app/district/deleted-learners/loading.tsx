import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";

/** Content-slot skeleton: the compact hero, the School / Search filter card, then the deleted learners table. */
export default function DistrictDeletedLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton compactHero>
        <div aria-hidden className="space-y-6">
          <Surface className="rounded-lg p-3 sm:p-4">
            <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
              <div className="space-y-2 sm:w-64">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-11 w-full" />
              </div>
              <div className="space-y-2 sm:min-w-56 sm:max-w-sm sm:flex-1">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-11 w-full lg:h-9" />
              </div>
            </div>
          </Surface>
          <Surface className="rounded-lg p-5">
            <TableSectionSkeleton bare showToolbar={false} rows={8} columns={6} />
          </Surface>
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
