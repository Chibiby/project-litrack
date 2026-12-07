import type { ReactNode } from "react";
import { PageFrame } from "@/components/shell/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { STAT_GRID } from "@/components/dashboard/teacher/stat-cards";
import { PageTitleSkeleton } from "@/components/loading/page-title-skeleton";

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
        <div aria-hidden data-slot="hero-skeleton" className="mb-4">
          <PageTitleSkeleton />
          <div className={`${STAT_GRID} mt-3 max-w-full sm:mt-4 lg:max-w-[46rem]`}>
            {Array.from({ length: heroStats }, (_, i) => (
              <Skeleton key={i} className="h-[7.625rem] rounded-xl" />
            ))}
          </div>
        </div>
      ) : compactHero ? (
        // SchoolHeadHero variant="compact" (CompactPageHeader): breadcrumb,
        // title and one line, under the page's mb-6.
        <PageTitleSkeleton className="mb-6" />
      ) : hero ? (
        // The page header: breadcrumb, title and one line, no card.
        <PageTitleSkeleton className={framed ? "mb-4" : "mb-6"} />
      ) : (
        <PageTitleSkeleton className={framed ? "mb-4" : "mb-6"} />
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
