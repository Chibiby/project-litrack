import { Skeleton } from "@/components/ui/skeleton";
import { STAT_GRID } from "@/components/dashboard/teacher/stat-cards";
import { TableSectionSkeleton } from "@/components/loading";

/**
 * The MOSY and BOSY Report busy states, shared by each route's `loading.tsx`
 * and the page's own Suspense fallback so one never morphs into a
 * differently shaped second before the content arrives.
 */

/** The stat cards, in the cards' own STAT_GRID at the loaded card height. */
export function AralReportStatsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div aria-hidden className={STAT_GRID}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-[7.625rem] rounded-lg" />
      ))}
    </div>
  );
}

/**
 * The whole report as it first paints: the AralPageHero band, the stat cards,
 * the ARAL note, the status tabs beside search and export, then the table.
 */
export function AralReportRouteSkeleton({ columns }: { columns: number }) {
  return (
    <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading report</span>
      <Skeleton aria-hidden className="mt-2 h-[9.625rem] rounded-xl" />
      <div aria-hidden className="mt-4 space-y-4">
        <AralReportStatsSkeleton />
        <Skeleton className="h-[2.875rem] rounded-lg" />
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Skeleton className="h-10 w-full max-w-md" />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Skeleton className="h-11 w-full sm:w-64 lg:h-9" />
            <Skeleton className="h-11 w-24 lg:h-9" />
          </div>
        </div>
        <TableSectionSkeleton rows={8} columns={columns} />
      </div>
    </div>
  );
}
