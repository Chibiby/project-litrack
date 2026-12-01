import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { STAT_GRID } from "@/components/dashboard/teacher/stat-cards";

/** A roster card: its title row (count, sort), then the table. */
function RosterCardSkeleton({ rows }: { rows: number }) {
  return (
    <Surface className="rounded-lg p-6">
      <div className="flex h-9 items-center justify-between gap-3">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-11 w-44 lg:h-9" />
      </div>
      <TableSectionSkeleton bare showToolbar={false} rows={rows} columns={5} className="mt-3" />
    </Surface>
  );
}

/**
 * Content-slot skeleton: the banded hero with the All schools button under
 * it, the Profile card (details grid and figure cards), then the Teachers and
 * Learners rosters. RoleShell stays mounted.
 */
export default function AdminSchoolDetailLoading() {
  return (
    <RouteLoadingOverlay>
      <PageSlide side="child">
        <SchoolHeadPageSkeleton hero>
          <div aria-hidden>
            {/* The page puts the button row mt-3 under the hero; the hero skeleton keeps mb-4. */}
            <div className="-mt-1 mb-4 flex justify-end">
              <Skeleton className="h-11 w-[7.5rem] lg:h-9" />
            </div>
            <div className="space-y-6">
              <Surface className="space-y-4 rounded-lg p-6">
                <div className="flex min-h-[3.375rem] flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <Skeleton className="h-6 w-28" />
                    <Skeleton className="h-4 w-48" />
                  </div>
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
                <div className="grid grid-cols-1 gap-x-6 gap-y-3 min-[420px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                  {Array.from({ length: 5 }, (_, i) => (
                    <div key={i} className="h-[3.625rem] space-y-1.5">
                      <Skeleton className="h-3.5 w-20" />
                      <Skeleton className="h-5 w-32" />
                    </div>
                  ))}
                </div>
                <div className={STAT_GRID}>
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-[7.625rem] rounded-lg" />
                  ))}
                </div>
              </Surface>
              <RosterCardSkeleton rows={8} />
              <RosterCardSkeleton rows={8} />
            </div>
          </div>
        </SchoolHeadPageSkeleton>
      </PageSlide>
    </RouteLoadingOverlay>
  );
}
