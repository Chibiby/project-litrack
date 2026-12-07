import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { PageTitleSkeleton } from "@/components/loading/page-title-skeleton";

/**
 * Mirrors the v2 dashboard's geometry — hero, four stat cards, two donut
 * panels beside a calendar and tasks rail, then chart and quick actions — so
 * the page does not reflow when the data lands.
 */
/** One stat card at the loaded card's height (122px): icon tile beside number, label and note. */
function StatSkeleton() {
  return (
    <Surface
      as="section"
      className="flex h-[7.625rem] items-center gap-4 rounded-lg px-4 sm:px-5"
      data-slot="stat-card-skeleton"
    >
      <Skeleton className="size-10 shrink-0 rounded-md sm:size-11" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-7 w-12" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-28 max-w-full" />
      </div>
    </Surface>
  );
}

function PanelSkeleton() {
  return (
    <Surface as="section" className="rounded-lg p-3 sm:p-5 xl:min-h-[30.375rem]">
      <div className="flex items-center gap-3">
        <Skeleton className="size-10 rounded-md sm:size-11" />
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="mt-4 flex items-center gap-6">
        <Skeleton className="mx-auto size-32 rounded-full sm:size-36 lg:mx-0" />
        <div className="hidden flex-1 space-y-3 lg:block">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-3 w-full" />
          ))}
        </div>
      </div>
      <Skeleton className="mt-4 h-9 w-full rounded-md lg:ml-auto lg:w-52 lg:rounded-full" />
    </Surface>
  );
}

export function TeacherDashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Loading your dashboard</span>

      <PageTitleSkeleton variant="greeting" />

      <div className="relative z-10 grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 2xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <StatSkeleton key={i} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <PanelSkeleton />
            <PanelSkeleton />
          </div>
        </div>
        <div className="flex flex-col gap-4 xl:-mt-4">
          <Skeleton className="hidden h-[25.75rem] w-full rounded-lg xl:block" />
          <Surface as="section" className="rounded-lg p-5">
            <Skeleton className="h-5 w-40" />
            <div className="mt-4 space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          </Surface>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
        <Skeleton className="order-2 h-64 w-full rounded-lg xl:order-none xl:h-[24.375rem]" />
        <Surface as="section" className="order-1 rounded-lg p-5 xl:order-none">
          <Skeleton className="h-5 w-32" />
          <div className="mt-4 grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 rounded-lg" />
            ))}
          </div>
        </Surface>
      </div>
    </div>
  );
}
