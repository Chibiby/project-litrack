import { Skeleton } from "@/components/ui/skeleton";

/**
 * The End of Terms busy states, shared by the routes' `loading.tsx` and the
 * page's own Suspense fallback so one never morphs into a differently-shaped
 * second before the content arrives.
 */

/** Under the banner: the four cards (StatCardRow: 2-up until 2xl), the auto-lock notice, the table panel. */
export function TermsReportBodySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading end of terms reports">
      <div className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-4 2xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-lg lg:h-[8.625rem]" />
        ))}
      </div>
      <Skeleton className="mt-3 h-[5.2rem] rounded-lg" />
      <Skeleton className="mt-3 h-96 rounded-lg sm:mt-4" />
    </div>
  );
}

/** The whole page as it first paints: gutter, banner, then the body. */
export function TermsReportRouteSkeleton() {
  return (
    <div className="w-full p-4 lg:p-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading end of terms reports</span>
      {/* The v2 banner: same box as the page's PageHero (15rem, lg 17rem). */}
      <Skeleton className="mt-2 h-[15rem] rounded-lg lg:h-[17rem]" />
      <TermsReportBodySkeleton />
    </div>
  );
}
