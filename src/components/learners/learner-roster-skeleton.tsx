import { Skeleton } from "@/components/ui/skeleton";
import { TableSectionSkeleton } from "@/components/loading";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";

/**
 * The roster's busy state, shared by the route's `loading.tsx` and the page's
 * own Suspense fallbacks.
 *
 * They must draw the same thing. `loading.tsx` is swapped out for the page as
 * soon as it streams, and the page then shows its own fallbacks while the
 * counts and rows resolve — so any difference between the two reads as one
 * skeleton morphing into a second before the content arrives. Sharing the
 * components is what keeps them from drifting apart again.
 */

/** The roster table panel — toolbar, header row, then rows. */
export function LearnerTableSkeleton() {
  return <TableSectionSkeleton rows={8} columns={7} />;
}

/**
 * The whole page as it first paints: title block, the four cards, the table.
 * Used by `loading.tsx`, so the geometry never shifts when the page takes over.
 */
export function LearnerRosterSkeleton() {
  return (
    <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading learners</span>

      {/* The v2 hero band: same box as the Learners PageHero (15rem; 196px from lg, where its quote shows). */}
      <Skeleton
        className="mt-2 h-[15rem] rounded-xl lg:h-[12.25rem]"
        data-slot="roster-header-skeleton"
      />

      <div className="relative z-10 mt-4">
        <StatGroupSkeleton variant="teachers" />
      </div>

      <div className="mt-4">
        <LearnerTableSkeleton />
      </div>
    </div>
  );
}
