import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";

/**
 * Content-slot skeleton: the banded hero, the School / Search filter card,
 * then the Learners / Teachers tabs beside Sort by, over the table. RoleShell
 * stays mounted.
 */
export default function AdminDeletedRecordsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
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
          <Surface className="rounded-lg">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 border-b border-border/60 px-4 pt-3 sm:px-5">
              <div className="flex h-11 items-center gap-6">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-28" />
              </div>
              <div className="w-full pb-3 sm:w-56">
                <Skeleton className="h-10 w-full" />
              </div>
            </div>
            <div className="p-4 sm:p-5">
              <TableSectionSkeleton bare showToolbar={false} rows={10} columns={6} />
            </div>
          </Surface>
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
