import { TableSectionSkeleton } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { STAT_GRID } from "@/components/dashboard/teacher/stat-cards";
import { AralTeachersBodySkeleton } from "@/components/admin/management/aral-teachers-skeleton";

/**
 * The IP Learners page while it loads, split as the page's four Suspense
 * boundaries are. Shared by the route's `loading.tsx` and those fallbacks.
 * Server-safe.
 */

/** The six summary cards, in the cards' own grid at their loaded height (dense, 94px, on a phone). */
export function IpLearnersCardsSkeleton() {
  return (
    <div aria-hidden className={STAT_GRID}>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-[5.875rem] rounded-lg sm:h-[7.625rem]" />
      ))}
    </div>
  );
}

/** A titled card: its header band, then a body of the given height. */
function PanelSkeleton({ body, footer = false }: { body: string; footer?: boolean }) {
  return (
    <Surface className="min-w-0 rounded-lg">
      <div className="border-b border-border/60 px-4 py-3">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="mt-1 h-3 w-64 max-w-full" />
      </div>
      <div className={body}>
        <TableSectionSkeleton bare showToolbar={false} rows={10} columns={5} className="h-full overflow-hidden" />
      </div>
      {footer ? (
        <div className="flex items-center justify-between gap-3 border-t px-4 py-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-24" />
        </div>
      ) : null}
    </Surface>
  );
}

/**
 * The two breakdowns: by IP group and by grade. `height` is the loaded card
 * height: the admin page lists bars, the district page a 260px pie, so shorter.
 */
export function IpLearnersBreakdownsSkeleton({ height = "h-[28.6875rem]" }: { height?: string }) {
  return (
    <div aria-hidden className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
      {["IP learners by group", "IP learners by grade"].map((name) => (
        <Surface key={name} className={`${height} min-w-0 rounded-lg`}>
          <div className="space-y-1.5 border-b border-border/60 px-4 py-3">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3.5 w-56" />
          </div>
          <div className="space-y-3 p-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-8" style={{ width: `${92 - i * 9}%` }} />
            ))}
          </div>
        </Surface>
      ))}
    </div>
  );
}

/**
 * The place tables: by district and by school, stacked and side by side from
 * 2xl. `schoolsOnly` is the district portal, which has the schools table alone.
 */
export function IpLearnersPlacesSkeleton({ schoolsOnly = false }: { schoolsOnly?: boolean }) {
  return (
    <div aria-hidden className="grid min-w-0 grid-cols-1 gap-4 2xl:grid-cols-2">
      {schoolsOnly ? null : <PanelSkeleton body="h-[30rem]" />}
      <PanelSkeleton body="h-[32.5rem]" footer />
    </div>
  );
}

/** The search card and the IP learner list: the same frame as the ARAL Tutors list. */
export const IpLearnersListSkeleton = AralTeachersBodySkeleton;
