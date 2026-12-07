import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { SummaryFacetIndexSkeleton } from "@/components/summary/summary-facet-index";
import { PageTitleSkeleton } from "@/components/loading/page-title-skeleton";

/**
 * One headline tile while its figure streams, at `StatCard`'s loaded height.
 * That height follows the tile's width, because the labels and notes wrap:
 * 122px from 24rem wide (two-up on a wide desktop), 142px from 18rem
 * (tablet, narrow desktop), 146px from 13rem (four-up at 2xl). Narrower is a
 * phone: 122px, or 142px for `wrapsOnPhone` ("Attendance this month" and
 * "Schools flagged" beside it take two lines there). The wrapper is the
 * container, so the tile reads its own track width; the grid sets that width,
 * not the content.
 */
export function DistrictStatSkeleton({ wrapsOnPhone = false }: { wrapsOnPhone?: boolean }) {
  return (
    <div className="@container/tile min-w-0" aria-hidden>
      <Surface
        as="section"
        className={`flex items-center gap-4 rounded-lg px-4 @[13rem]/tile:h-[9.125rem] @[18rem]/tile:h-[8.875rem] @[24rem]/tile:h-[7.625rem] sm:px-5 ${wrapsOnPhone ? "h-[8.875rem]" : "h-[7.625rem]"}`}
        data-slot="stat-card-skeleton"
      >
        <Skeleton className="size-10 shrink-0 rounded-md sm:size-11" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-7 w-12" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-28 max-w-full" />
        </div>
      </Surface>
    </div>
  );
}

/** The attention rail while tickets and compliance load: its header row, then the list. */
export function DistrictAttentionSkeleton() {
  return (
    <Surface as="section" className="rounded-lg" aria-hidden>
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <Skeleton className="size-10 rounded-md" />
        <Skeleton className="h-5 w-40" />
      </div>
      <div className="space-y-3 px-4 pb-4 pt-4 sm:px-5">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    </Surface>
  );
}

/**
 * The district overview's first paint, block for block: greeting hero, the
 * four headline tiles, the summaries index under them, and the calendar and
 * attention rail beside both from xl. The districts panel is left out: it shows
 * only for a division admin or one with several districts. The route's
 * `loading.tsx` draws this, so the handover to the page's own per-tile
 * fallbacks does not move anything.
 */
export function DistrictOverviewSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Loading your overview</span>

      <PageTitleSkeleton variant="greeting" />

      <div className="relative z-10 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 2xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <DistrictStatSkeleton key={i} wrapsOnPhone={i >= 2} />
            ))}
          </div>
          <div className="mt-2 hidden xl:block" aria-hidden>
            <SummariesSkeleton />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4 xl:-mt-4">
          <Skeleton className="hidden h-[25.75rem] w-full rounded-lg xl:block" aria-hidden />
          <DistrictAttentionSkeleton />
        </div>
      </div>

      {/* Below xl the summaries follow the attention rail, as the page's DOM order does. */}
      <div className="mt-2 xl:hidden" aria-hidden>
        <SummariesSkeleton />
      </div>
    </div>
  );
}

/** The "Summaries" heading row, then the facet cards two to a row. */
function SummariesSkeleton() {
  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <Skeleton className="size-10 shrink-0 rounded-xl" />
        {/* Title line (24px, 28px from sm), then the description: two lines on a phone, one from sm. */}
        <div className="min-w-0 flex-1">
          <div className="flex h-6 items-center sm:h-7">
            <Skeleton className="h-5 w-28" />
          </div>
          <div className="flex h-10 flex-col justify-center gap-1.5 sm:h-5">
            <Skeleton className="h-3.5 w-64 max-w-full" />
            <Skeleton className="h-3.5 w-28 sm:hidden" />
          </div>
        </div>
      </div>
      <SummaryFacetIndexSkeleton gridColsXl={2} className="pt-0" />
    </>
  );
}
