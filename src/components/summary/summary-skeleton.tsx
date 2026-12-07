import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { TableSectionSkeleton } from "@/components/loading";

/** The toolbar's lower strip while the facet loads: coverage line, period controls, Export. */
export function SummaryPeriodBarSkeleton() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between" aria-hidden>
      <div className="min-w-0">
        <Skeleton className="h-6 w-56 max-w-full" />
        <Skeleton className="mt-0.5 h-5 w-72 max-w-full" />
      </div>
      <Skeleton className="h-11 w-full sm:w-28 lg:h-9" />
    </div>
  );
}

/** Server-safe placeholder for a facet's results: two section cards. */
export function SummaryResultsSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <TableSectionSkeleton rows={5} columns={5} className="rounded-lg" />
      <TableSectionSkeleton rows={5} columns={5} className="rounded-lg" />
    </div>
  );
}

/**
 * Whole-page placeholder for a facet route, in the order the page paints:
 * the framed hero, the Back to summaries button, the filter card (scope
 * toggle and pickers over the period bar), the school search, then results.
 */
export function SummaryFacetSkeleton() {
  return (
    <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading summary</span>
      <Skeleton className="mb-6 mt-2 h-32 w-full rounded-xl lg:h-[9.875rem]" aria-hidden />
      <div className="space-y-4" aria-hidden>
        <Skeleton className="h-11 w-44 lg:h-9" />
        <Surface className="rounded-lg">
          <div className="flex flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:items-end lg:px-5">
            <div className="space-y-1.5 lg:w-72">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-11 w-full" />
            </div>
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-11 w-full lg:h-9" />
                </div>
              ))}
            </div>
          </div>
          <div className="border-t border-border/60 p-3 sm:p-4 lg:px-5">
            <SummaryPeriodBarSkeleton />
          </div>
        </Surface>
        <div className="space-y-1.5 sm:max-w-xl">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-11 w-full lg:h-9" />
        </div>
        <SummaryResultsSkeleton />
      </div>
    </div>
  );
}
