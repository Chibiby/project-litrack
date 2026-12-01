import { TableSectionSkeleton } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { STAT_GRID } from "@/components/dashboard/teacher/stat-cards";

/**
 * The ARAL Tutors page while it loads, split as the page's two Suspense
 * boundaries are. Shared by the route's `loading.tsx` and those fallbacks so
 * the busy state never changes shape before the content lands. Server-safe.
 */

/** The three summary cards, in the cards' own grid at their loaded height. */
export function AralTeachersCardsSkeleton() {
  return (
    <div aria-hidden className={STAT_GRID}>
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-[10.375rem] rounded-lg" />
      ))}
    </div>
  );
}

/** The search card, then the tutor list card: its title row, the table and the pager. */
export function AralTeachersBodySkeleton() {
  return (
    <div aria-hidden className="space-y-4">
      <Surface className="rounded-lg p-4">
        <Skeleton className="h-11 w-full lg:h-9" />
        <Skeleton className="mt-1 h-4 w-24" />
      </Surface>
      <Surface className="min-w-0 rounded-lg">
        <div className="flex items-center justify-between gap-3 px-3 pt-4 sm:px-4">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-5 w-24" />
        </div>
        <TableSectionSkeleton bare showToolbar={false} rows={10} columns={6} className="mt-3" />
        <div className="flex items-center justify-between gap-3 border-t px-3 py-3 sm:px-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-9 w-48" />
        </div>
      </Surface>
    </div>
  );
}
