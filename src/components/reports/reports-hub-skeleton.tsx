import { Skeleton } from "@/components/ui/skeleton";

/**
 * The placeholder for `ReportsHub`: the class filter card (when the page has
 * class choices), the report cards grid, and the "Recent downloads" card.
 * Server-safe, CSS only. Keep it in step with reports-hub.tsx.
 */
export function ReportsHubSkeleton({ filters = 2, cards = 5 }: { filters?: number; cards?: number }) {
  return (
    <div aria-hidden data-slot="reports-hub-skeleton" className="space-y-5">
      <div className="rounded-lg border border-border bg-card">
        {filters > 0 ? (
          <div className="border-b border-border p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
              {Array.from({ length: filters }, (_, i) => (
                <div key={i} className="space-y-1.5">
                  <Skeleton className="h-4 w-14" />
                  <Skeleton className="h-11 w-full lg:h-9 lg:w-56" />
                </div>
              ))}
            </div>
            <Skeleton className="mt-3 h-4 w-64 max-w-full" />
          </div>
        ) : null}
        <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="flex min-h-[9.5rem] flex-col rounded-lg border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <Skeleton className="size-11 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className="h-3.5 w-2/3" />
                </div>
              </div>
              <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-11 w-24 lg:h-9" />
              </div>
            </div>
          ))}
      </div>
      </div>
      <div className="rounded-lg border border-border bg-card p-4">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="mt-1.5 h-3 w-full max-w-md" />
        <div className="mt-3 space-y-0">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex gap-3 border-b border-border/40 py-3 last:border-0">
              {Array.from({ length: 5 }, (_, c) => (
                <Skeleton key={c} className="h-4 min-w-[60px] flex-1" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
