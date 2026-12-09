import { Skeleton } from "@/components/ui/skeleton";
import { TableSectionSkeleton } from "@/components/loading";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";
import { PageTitleSkeleton } from "@/components/loading/page-title-skeleton";

/**
/**
 * The ARAL Profiling page as it first paints: the hero band, the stat group,
 * then the list card (tabs, toolbar, table) beside the Preview panel. Server-
 * safe, CSS only. Keep it in step with the profiling page.
 */
export function ProfilingRouteSkeleton() {
  return (
    <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading ARAL Profiling</span>
      <div aria-hidden data-slot="profiling-skeleton">
        <PageTitleSkeleton />
        <div>
          <StatGroupSkeleton variant="teachers" />
        </div>
        <div className="mt-4">
          <ProfilingListSkeleton />
        </div>
      </div>
    </div>
  );
}

/** The list card beside the Preview panel, as `ListLayout` lays them out at 7/3. */
export function ProfilingListSkeleton() {
  return (
    <div aria-hidden className="grid gap-4 lg:grid-cols-10 lg:items-start">
      <div className="min-w-0 space-y-3 snow-cap rounded-lg border border-border/60 bg-card pb-3 lg:col-span-7">
        <div className="flex gap-4 border-b border-border/70 px-3 py-3 sm:px-4">
          <Skeleton className="h-5 w-12" />
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-5 w-24" />
        </div>
        <div className="flex flex-wrap gap-2 px-3 sm:px-4">
          <Skeleton className="h-11 w-full sm:w-80 lg:h-9" />
          <Skeleton className="h-11 w-full sm:w-48 lg:h-9" />
        </div>
        {/* ListLayout's table-area floor, so the list lands without a jump. */}
        <div className="min-h-[32rem]">
          <TableSectionSkeleton rows={8} columns={6} showToolbar={false} />
        </div>
      </div>
      <div className="hidden min-h-48 snow-cap rounded-lg border border-border/60 bg-card p-4 lg:col-span-3 lg:block">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="mx-auto mt-10 size-6 rounded-full" />
        <Skeleton className="mx-auto mt-3 h-4 w-36" />
        <Skeleton className="mx-auto mt-2 h-3.5 w-52" />
      </div>
    </div>
  );
}
