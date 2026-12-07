import { Skeleton } from "@/components/ui/skeleton";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";

/**
 * The End of Terms busy states, shared by the routes' `loading.tsx` and the
 * page's own Suspense fallback so one never morphs into a differently-shaped
 * second before the content arrives.
 */

/** Under the banner: the stat group (headline and ring), the auto-lock notice, the table panel. */
export function TermsReportBodySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading end of terms reports">
      <div className="mt-3 sm:mt-4">
        <StatGroupSkeleton variant="teachers" />
      </div>
      <Skeleton className="mt-3 h-[5.2rem] rounded-lg" />
      <Skeleton className="mt-3 h-96 rounded-lg sm:mt-4" />
    </div>
  );
}

/** The whole page as it first paints: gutter, banner, then the body. */
export function TermsReportRouteSkeleton() {
  return (
    <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading end of terms reports</span>
      {/* The v2 banner: same box as the page's PageHero (15rem, lg 17rem). */}
      <Skeleton className="mt-2 h-[15rem] rounded-lg lg:h-[17rem]" />
      <TermsReportBodySkeleton />
    </div>
  );
}
