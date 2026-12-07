import type { ReactNode } from "react";
import { PageFrame } from "@/components/shell/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { STAT_GRID } from "@/components/dashboard/teacher/stat-cards";

/**
 * Busy state matching `SchoolHeadPage`'s chrome.
 *
 * Every tabbed School Head route shows the same header-plus-tab-bar frame, so
 * the skeleton reproduces it once. Without this, a soft nav between tabs
 * replaced the whole frame with a bare card skeleton and the header appeared to
 * jump — the tabs are identical across the panels, so redrawing them is a lie.
 *
 * `tabs` is a count, not labels: at skeleton time the widths are all that show.
 *
 * `hero` draws the banded hero block a converted page's first paint shows
 * instead of the title-and-description pair — the same block
 * `TeacherDashboardSkeleton` uses for its hero, so a route's `loading.tsx`
 * keeps matching that route's first paint (`docs/school-head-ui-rework.md`
 * section 1.7).
 *
 * `heroStats` is for a hero that carries stat tiles in its band
 * (`SchoolHeadHero`'s `stats`): the band is then about three times as tall,
 * so the skeleton draws the title lines and the tiles in the same grid.
 */
export function SchoolHeadPageSkeleton({
  tabs = 0,
  hero = false,
  heroStats = 0,
  compactHero = false,
  framed = true,
  children,
}: {
  tabs?: number;
  hero?: boolean;
  /** Stat tiles inside the hero band (implies `hero`). */
  heroStats?: number;
  /** The compact hero (`SchoolHeadHero variant="compact"`) instead of the banded one. */
  compactHero?: boolean;
  /** Matches the page shells' shared container (`PageFrame`). Settings pages turn it off. */
  framed?: boolean;
  children?: ReactNode;
}) {
  const body = (
    <>
      {heroStats > 0 ? (
        <div
          aria-hidden
          data-slot="hero-skeleton"
          className="mb-4 mt-2 rounded-xl border border-border/60 bg-card/45 px-4 py-4 sm:px-5 sm:py-6 lg:px-8 lg:py-4"
        >
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="mt-2 h-7 w-56 max-w-[52%] lg:h-10" />
          <Skeleton className="mt-2 h-4 w-72 max-w-[52%]" />
          <div className={`${STAT_GRID} mt-3 max-w-full sm:mt-4 lg:max-w-[46rem]`}>
            {Array.from({ length: heroStats }, (_, i) => (
              <Skeleton key={i} className="h-[7.625rem] rounded-xl" />
            ))}
          </div>
        </div>
      ) : compactHero ? (
        // SchoolHeadHero variant="compact" (CompactPageHeader): breadcrumb,
        // title and one line in a plain card, under the page's mb-6.
        <div
          aria-hidden
          data-slot="hero-skeleton"
          className="mb-6 mt-2 rounded-lg border border-border/70 bg-card px-4 py-4 sm:px-5 sm:py-5"
        >
          <Skeleton className="mb-1 h-5 w-48" />
          <Skeleton className="h-7 w-40 sm:h-8" />
          <Skeleton className="mt-1 h-[1.1875rem] w-72 max-w-full" />
        </div>
      ) : hero ? (
        // The banded hero's loaded height: 117px on a phone (title and a
        // subtitle that wraps to two lines), 134px from sm, 154px from lg.
        <Skeleton
          className={framed ? "mb-4 mt-2 h-[7.3125rem] w-full rounded-xl sm:h-[8.375rem] lg:h-[9.625rem]" : "mb-6 mt-2 h-60 w-full rounded-lg lg:h-[19rem]"}
          aria-hidden
        />
      ) : (
        <div className={framed ? "mb-4" : "mb-6"} aria-hidden>
          <Skeleton className="h-7 w-52" />
          <Skeleton className="mt-2 h-4 w-80 max-w-full" />
        </div>
      )}

      {tabs > 0 ? (
        <div
          className={`${framed ? "mb-4" : "mb-6"} flex items-center gap-1 border-b border-border/70 pb-2`}
          aria-hidden
        >
          {Array.from({ length: tabs }).map((_, i) => (
            <Skeleton key={i} className="h-6 w-24" />
          ))}
        </div>
      ) : null}

      {children}
    </>
  );
  return (
    <div
      className="w-full p-4 pt-1 lg:p-6 lg:pt-1"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading page</span>
      {framed ? <PageFrame>{body}</PageFrame> : body}
    </div>
  );
}
