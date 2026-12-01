import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { TableSectionSkeleton } from "@/components/loading";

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

/**
 * One roster stat card, at the loaded card's height (122px): the icon tile
 * beside the number, label and note. These four are read-only — there is no
 * action link on the last line to leave room for.
 */
function StatCardSkeleton() {
  return (
    <Surface
      as="section"
      className="flex h-[7.625rem] items-center gap-4 rounded-lg px-4 sm:px-5"
      data-slot="stat-card-skeleton"
    >
      <Skeleton className="size-11 shrink-0 rounded-md" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-7 w-12" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-32 max-w-full" />
      </div>
    </Surface>
  );
}

/** The four-card row, matching StatCardRow's grid exactly (2-up until 2xl). */
export function LearnerStatCardsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 2xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <StatCardSkeleton key={i} />
      ))}
    </div>
  );
}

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
    <div className="w-full p-4 lg:p-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading learners</span>

      {/* The v2 hero band: same box as the Learners PageHero (15rem; 196px from lg, where its quote shows). */}
      <Skeleton
        className="mt-2 h-[15rem] rounded-xl lg:h-[12.25rem]"
        data-slot="roster-header-skeleton"
      />

      <div className="relative z-10 mt-4">
        <LearnerStatCardsSkeleton />
      </div>

      {/* The Active / Removed list tabs, with "Enroll learner" on the right. */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex h-10 items-center gap-6">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-32" />
        </div>
        <Skeleton className="h-10 w-44 rounded-xl" />
      </div>

      <div className="mt-4">
        <LearnerTableSkeleton />
      </div>
    </div>
  );
}
