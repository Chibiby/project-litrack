import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { TableSectionSkeleton } from "@/components/loading";

/**
 * The ARAL Profiling page as it first paints: the hero band, the four stat
 * cards (Completed carries a progress bar, so its row stands taller), the
 * status pills beside search and the section filter, the table, then the
 * "About ARAL Profiling" note. Server-safe, CSS only. Keep it in step with
 * the profiling page.
 */
export function ProfilingRouteSkeleton() {
  return (
    <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading ARAL Profiling</span>
      <div aria-hidden data-slot="profiling-skeleton">
        <Skeleton className="mt-2 h-[9.625rem] rounded-xl" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 2xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton
              key={i}
              className={i < 2 ? "h-[7.625rem] rounded-lg 2xl:h-[9.625rem]" : "h-[9.625rem] rounded-lg"}
            />
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-11 w-[4.5rem] rounded-full lg:h-9" />
            <Skeleton className="h-11 w-28 rounded-full lg:h-9" />
            <Skeleton className="h-11 w-32 rounded-full lg:h-9" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Skeleton className="h-11 w-full sm:w-64 lg:h-9" />
            <Skeleton className="h-11 w-full sm:w-56 lg:h-9" />
            <Skeleton className="h-11 w-full sm:w-40 lg:h-9" />
          </div>
        </div>
        <div className="mt-4">
          <TableSectionSkeleton rows={8} columns={7} />
        </div>
        <Surface className="mt-4 space-y-3 rounded-lg p-4 sm:p-5">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-9 rounded-xl" />
            <Skeleton className="h-5 w-40" />
          </div>
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-2/3" />
          <Skeleton className="h-3 w-48" />
        </Surface>
      </div>
    </div>
  );
}
