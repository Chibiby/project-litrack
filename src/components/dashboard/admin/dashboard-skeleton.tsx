import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { ChartCardSkeleton } from "@/components/loading";

/**
 * Mirrors the Super Admin dashboard block for block (`loadAdminDashboard`):
 * the banner, the bento (enrolled box + four compliance tiles), learners by
 * grade beside the ARAL load list, the calendar / attention / quick-actions
 * rail, then the attendance and reading-level charts stacked full width.
 */

function EnrolledBoxSkeleton() {
  return (
    <Surface as="section" className="flex min-w-0 flex-col gap-4 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <Skeleton className="mt-1 h-4 w-28" />
        <Skeleton className="h-11 w-32 rounded-full lg:h-8" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-10 w-44 sm:h-11" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-11 min-w-28 max-w-44 flex-1 rounded-full lg:h-9" />
        <Skeleton className="h-11 min-w-28 max-w-44 flex-1 rounded-full lg:h-9" />
      </div>
      <div className="rounded-xl border border-border/60 p-2.5">
        <Skeleton className="mx-1 mb-2 h-3 w-10" />
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-1.5 rounded-lg border border-border/60 p-2.5 sm:p-3">
              <div className="flex items-start justify-between gap-1.5">
                <Skeleton className="mt-1 h-3 w-16" />
                <Skeleton className="size-6 rounded-full sm:size-7" />
              </div>
              <Skeleton className="h-6 w-14" />
              <Skeleton className="h-2.5 w-16" />
            </div>
          ))}
        </div>
      </div>
    </Surface>
  );
}

function ComplianceTilesSkeleton() {
  return (
    <Surface as="section" className="grid min-w-0 grid-cols-2 gap-2.5 p-2.5 sm:gap-3 sm:p-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex min-h-[9.5rem] flex-col gap-3 rounded-xl border border-border/60 p-3.5 sm:p-4">
          <div className="flex items-start justify-between gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="size-8 rounded-full" />
          </div>
          <Skeleton className="h-9 w-16 sm:h-10" />
          <Skeleton className="mt-auto h-3 w-20" />
        </div>
      ))}
    </Surface>
  );
}

/** Learners by grade beside the ARAL load list (`AdminLearnerMixSection`). */
export function AdminLearnerMixSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2" aria-hidden>
      <ChartCardSkeleton chartHeight={290} className="rounded-lg" />
      <Surface as="section" className="rounded-lg">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-9 w-20 rounded-full" />
        </div>
        <div className="flex flex-col gap-2 p-3 sm:p-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      </Surface>
    </div>
  );
}

/** Attendance and reading levels, stacked full width (`AdminChartsSection`). */
export function AdminChartsSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-4" aria-hidden>
      <ChartCardSkeleton chartHeight={316} className="rounded-lg" />
      <ChartCardSkeleton chartHeight={316} className="rounded-lg" />
    </div>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Loading the dashboard</span>

      {/* Banner: PageHero's height (15rem, 9.5rem on desktop). */}
      <Skeleton className="mt-2 h-[15rem] w-full rounded-xl lg:h-[9.5rem]" />

      <div className="relative z-10 grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <EnrolledBoxSkeleton />
            <ComplianceTilesSkeleton />
          </div>
          <AdminLearnerMixSkeleton />
        </div>

        <div className="flex min-w-0 flex-col gap-4 xl:-mt-4">
          {/* Calendar: desktop rail only. */}
          <Skeleton className="hidden h-[17.5rem] w-full rounded-lg xl:block" />
          <Surface as="section" className="rounded-lg p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-md" />
              <Skeleton className="h-5 w-40" />
            </div>
            <Skeleton className="mt-4 h-12 w-full" />
          </Surface>
          <Surface as="section" className="rounded-lg">
            <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
              <Skeleton className="size-10 rounded-md" />
              <Skeleton className="h-5 w-32" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 px-4 pb-4 pt-3 sm:gap-3 sm:px-5 sm:pb-5 lg:grid-cols-4 xl:grid-cols-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          </Surface>
        </div>
      </div>

      <AdminChartsSkeleton />
    </div>
  );
}
