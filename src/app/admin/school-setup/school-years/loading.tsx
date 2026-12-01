import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";

/**
 * Content-slot skeleton: the banded hero with its "Add school year" button
 * under it, the "Active school year" card, the search card, then the
 * school-years table. RoleShell stays mounted.
 */
export default function AdminSchoolYearsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div aria-hidden>
          {/* The hero's topRight action drops under the band, `mt-3` below it. */}
          <div className="-mt-1 mb-4 flex justify-end">
            <Skeleton className="h-11 w-40 lg:h-9" />
          </div>
          <div className="space-y-6">
            <Surface className="rounded-lg">
              <div className="space-y-1 border-b border-border/60 px-5 py-4">
                <Skeleton className="h-6 w-44" />
                <Skeleton className="h-5 w-96 max-w-full" />
              </div>
              <div className="space-y-3 p-5">
                {Array.from({ length: 3 }, (_, i) => (
                  <Skeleton key={i} className="h-10 w-full rounded-md" />
                ))}
              </div>
            </Surface>
            <div className="space-y-4">
              <Surface className="space-y-1 rounded-lg p-4">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-11 w-full max-w-md lg:h-9" />
              </Surface>
              <TableSectionSkeleton rows={8} columns={5} />
            </div>
          </div>
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
