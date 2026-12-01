import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

/**
 * The placeholder for `DiscrepancyList`: open group cards, each with its
 * title and count, the description and "How to fix" lines, then the rows
 * (name, placement, teacher). Server-safe, CSS only. Keep it in step with
 * discrepancy-list.tsx.
 */
export function DiscrepancyListSkeleton({ groups = 2, rows = 4 }: { groups?: number; rows?: number }) {
  return (
    <div aria-hidden data-slot="discrepancy-list-skeleton" className="flex flex-col gap-4">
      {Array.from({ length: groups }, (_, g) => (
        <Surface key={g} className="rounded-lg">
          <div className="flex items-start gap-3 px-4 py-3 sm:px-5">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-56 max-w-full" />
                <Skeleton className="h-5 w-8 rounded-full" />
              </div>
              <Skeleton className="h-3.5 w-full max-w-xl" />
              <Skeleton className="h-3.5 w-3/4 max-w-lg" />
            </div>
            <Skeleton className="mt-1 size-4 shrink-0" />
          </div>
          <div className="border-t border-border/60">
            {Array.from({ length: rows }, (_, r) => (
              <div
                key={r}
                className="flex flex-col gap-1.5 border-b border-border/60 px-4 py-2.5 last:border-0 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
              >
                <Skeleton className="h-4 w-40 sm:flex-1" />
                <Skeleton className="h-4 w-32 sm:w-56" />
                <Skeleton className="h-4 w-28 sm:w-52" />
              </div>
            ))}
          </div>
        </Surface>
      ))}
    </div>
  );
}
