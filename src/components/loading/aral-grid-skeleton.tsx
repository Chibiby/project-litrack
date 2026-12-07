import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { TERM_PERIODS } from "@/lib/terms/windows";
import { cn } from "@/lib/utils";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";
import { PageTitleSkeleton } from "@/components/loading/page-title-skeleton";

/**
 * Busy state for the three ARAL weekly/monthly grid sheets.
 *
 * Two entry points, one drawing. `AralGridSkeleton` (via the three presets) is
 * the sheet on its own, stat cards included, handed to each page's
 * `<Suspense fallback>`; the `*RouteSkeleton` exports wrap that same preset in
 * the gutter and the page header (hero band and cross-link row) and are what
 * each route's `loading.tsx` renders.
 *
 * The split is the padding contract. `loading.tsx` replaces the page whole,
 * `AppShell` included, so it owns the gutter and has to draw the header
 * itself. The fallback lands *inside* `AppShell`'s already-padded
 * `<main className="w-full p-4 pt-1 lg:p-6 lg:pt-1">`, below the real hero and links — so
 * the bare preset must carry neither. Give padding to the shared piece instead
 * and one of the two paths double-pads; draw no header in the boundary and the
 * sheet sits about 250px too high, then jumps down the moment the page
 * streams. That jump is the regression this file exists to prevent.
 *
 * `TableSectionSkeleton` is deliberately not reused here. It draws every column
 * as an equal `flex-1` bar, and these grids are the opposite shape: a 2.5rem
 * index, a 180–200px learner name, then a long run of narrow numeric cells. The
 * equal-width version put its widest bar where the narrowest cell lands, so the
 * handover visibly reflowed.
 *
 * Server-safe and CSS-only — no `"use client"`, so it costs no client JS.
 */

/** The violet banner shell both grid sheets open with. */
const BANNER_SHELL =
  "mb-4 rounded-xl border border-aral-200 bg-aral-50/70 p-4 dark:border-aral-900/60 dark:bg-aral-950/30";

/** Matches `AralDateNav`'s own container and the term sheet's plain toolbar. */
const CARD_HEADER =
  "flex flex-wrap items-center gap-3 border-b border-border/60 p-4";

export type AralGridBanner = "items" | "progress" | "chips" | "none";

/**
 * Which control bar sits above the grid.
 *
 * `week-nav` and `month-nav` are both `AralDateNav`, and both now open with a
 * square icon button and a period dropdown, but they are not the same row: the
 * weekly sheet puts the Filter popover in `actions` on the right, while the
 * monthly sheet keeps Filter on the left in `filter`, followed by its facet
 * selects. One shared variant drew the monthly row with wide labelled
 * navigation buttons it does not have.
 */
export type AralGridHeader = "week-nav" | "month-nav" | "toolbar";

export interface AralGridSkeletonProps {
  /** Roster rows drawn. Matches the default page size closely enough to fill. */
  rows?: number;
  /** `min-w` of the learner-name column, mirroring the grid's own value. */
  nameWidth?: number;
  /** Attendance carries a Section column between the name and the day cells. */
  sectionColumn?: boolean;
  /** The repeating narrow block: 7 days, 5 reading scales, 8 subjects. */
  dataColumns?: number;
  /** `min-w` of one cell in that block (68 days / 84 scales / 104 subjects). */
  dataColumnWidth?: number;
  /** Narrow columns after the block — P/A/E/%, Remarks+Actions, or Average. */
  tailColumns?: number;
  /** A wide free-text column closing the row (attendance's Remarks). */
  trailingWide?: boolean;
  /** Two header rows, for the term sheet's `colgroup` grouping. */
  groupedHeader?: boolean;
  header?: AralGridHeader;
  banner?: AralGridBanner;
  /** Violet cards below the grid. */
  infoCards?: 0 | 1 | 2;
  /** A single full-width violet card above the grid (the term sheet's lock note). */
  leadInfoCard?: boolean;
  /** The `LearnerListFooter` pager. Attendance has none — it does not paginate. */
  footer?: boolean;
  /**
   * The stat group the sheet opens with (headline, four breakdown cards and
   * the ring). It streams inside the same Suspense boundary as the grid, so
   * the preset draws it too.
   */
  stats?: boolean;
  className?: string;
}

/** One violet info card — icon tile, title line, body line. */
function InfoCardSkeleton() {
  return (
    <div
      className="flex gap-3 rounded-xl border border-aral-200 bg-aral-50/70 p-4 dark:border-aral-900/60 dark:bg-aral-950/30"
      data-slot="info-card-skeleton"
    >
      <Skeleton className="size-9 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <Skeleton className="mt-0.5 h-4 w-[45%]" />
        <Skeleton className="mt-3 h-3.5 w-[85%]" />
        <Skeleton className="mt-2 h-3.5 w-[60%]" />
      </div>
    </div>
  );
}

/** The attendance week-status banner: one title line per item (descriptions are tooltips). */
function BannerItems() {
  return (
    <section
      className="mb-4 rounded-lg border border-aral-200 bg-aral-50/70 px-4 py-3 dark:border-aral-900/60 dark:bg-aral-950/30"
      data-slot="aral-grid-banner"
      aria-hidden
    >
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-2">
            <Skeleton className="size-2.5 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-[50%]" />
          </div>
        ))}
      </div>
    </section>
  );
}

/** Status text, a progress bar, and three stat tiles — the monthly banner. */
function BannerProgress() {
  return (
    <section className={BANNER_SHELL} data-slot="aral-grid-banner" aria-hidden>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="mt-2 h-3.5 w-[90%]" />
        </div>

        <div className="min-w-0">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="mt-2 h-4 w-[70%]" />
          <Skeleton className="mt-2 h-2 w-full rounded-full" />
        </div>

        <div className="flex flex-wrap gap-2 md:col-span-2 xl:col-span-1">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-24 rounded-lg" />
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * The term switcher — an eyebrow over a row of two-line chip buttons.
 *
 * The count comes from `TERM_PERIODS`, not a literal: the sheet renders one chip
 * per term window, so a fourth term would add a chip here and a hardcoded number
 * would quietly draw the wrong row.
 */
function BannerChips() {
  return (
    <section className="mb-4" data-slot="aral-grid-banner" aria-hidden>
      <Skeleton className="h-3 w-20" />
      <div className="mt-2 flex flex-wrap gap-2">
        {TERM_PERIODS.map((term) => (
          <Skeleton key={term} className="h-12 w-[8.5rem] rounded-lg" />
        ))}
      </div>
    </section>
  );
}

/**
 * `AralGridSkeleton` is exported for reuse, but the three presets below are the
 * intended entry points — they keep every column count in this file, so a route
 * never restates a number that belongs to the grid.
 */
export function AralGridSkeleton({
  rows = 8,
  nameWidth = 200,
  sectionColumn = false,
  dataColumns = 5,
  dataColumnWidth = 84,
  tailColumns = 1,
  trailingWide = false,
  groupedHeader = false,
  header = "week-nav",
  banner = "none",
  infoCards = 0,
  leadInfoCard = false,
  footer = false,
  stats,
  className,
}: AralGridSkeletonProps) {
  // Widths come through `style` rather than `min-w-[…]`: Tailwind generates
  // arbitrary values by scanning source text, so a class built from a variable
  // is never emitted and the column would collapse.
  const nameStyle = { minWidth: nameWidth };
  const dataStyle = { minWidth: dataColumnWidth };

  return (
    <div className={className} data-slot="aral-grid-skeleton" aria-hidden>
      {stats ? (
        <div className="mb-4 mt-4" data-slot="aral-stats-skeleton">
          <StatGroupSkeleton variant="teachers" />
        </div>
      ) : null}
      {banner === "items" ? <BannerItems /> : null}
      {banner === "progress" ? <BannerProgress /> : null}
      {banner === "chips" ? <BannerChips /> : null}

      {leadInfoCard ? (
        <div className="mb-4">
          <InfoCardSkeleton />
        </div>
      ) : null}

      <Card>
        <div className={CARD_HEADER} data-slot="aral-grid-header">
          {header === "week-nav" ? (
            <>
              {/* Period dropdown, then the two step buttons — a phone stacks
                  them the way `AralDateNav` does, so nothing shifts on hydrate. */}
              <div className="grid w-full grid-cols-2 gap-2 sm:contents">
                <Skeleton className="h-11 w-full rounded-lg sm:w-9 lg:h-9" />
                {/* `sm:order-none` because at `sm` the wrapper is `contents` and
                    this becomes a flex item of the row, where `order-first`
                    would jump it ahead of the step button. */}
                <Skeleton className="order-first col-span-2 h-11 w-full rounded-lg sm:order-none sm:w-[21rem] lg:h-9" />
                <Skeleton className="h-11 w-full rounded-lg sm:w-9 lg:h-9" />
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
                <Skeleton className="h-11 w-[92px] rounded-lg lg:h-9" />
                <Skeleton className="h-11 w-[130px] rounded-lg lg:h-9" />
                <Skeleton className="h-11 w-[76px] rounded-lg lg:h-9" />
              </div>
            </>
          ) : null}

          {header === "month-nav" ? (
            <>
              <div className="grid w-full grid-cols-2 gap-2 sm:contents">
                <Skeleton className="h-11 w-full rounded-lg sm:w-9 lg:h-9" />
                <Skeleton className="order-first col-span-2 h-11 w-full rounded-lg sm:order-none sm:w-[13rem] lg:h-9" />
                <Skeleton className="h-11 w-full rounded-lg sm:w-9 lg:h-9" />
              </div>
              {/* Filter, then the Section and Gender facets; Section only when
                  the grade has any. */}
              <div className="grid w-full grid-cols-2 gap-2 sm:contents">
                <Skeleton className="h-11 w-full rounded-lg sm:w-[92px] lg:h-9" />
                <Skeleton className="h-11 w-full rounded-lg sm:w-[150px] lg:h-9" />
                <Skeleton className="h-11 w-full rounded-lg sm:w-[150px] lg:h-9" />
              </div>
              <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
                <Skeleton className="h-11 w-[92px] rounded-lg sm:w-[180px] lg:h-9" />
              </div>
            </>
          ) : null}

          {header === "toolbar" ? (
            <>
              <Skeleton className="h-9 w-[92px] rounded-lg" />
              <Skeleton className="h-9 w-full rounded-md sm:w-[16rem]" />
              <div className="ml-auto flex items-center gap-2">
                <Skeleton className="h-9 w-[104px] rounded-lg" />
                <Skeleton className="h-9 w-[132px] rounded-lg" />
              </div>
            </>
          ) : null}
        </div>

        <CardContent className="p-0">
          <div className="overflow-x-auto" data-slot="aral-grid-table">
            <div className="min-w-full">
              {groupedHeader ? (
                <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
                  <Skeleton
                    className="h-3.5"
                    style={{ width: 40 + nameWidth }}
                  />
                  <Skeleton
                    className="h-3.5 flex-1"
                    style={{ minWidth: dataColumns * dataColumnWidth }}
                  />
                  <Skeleton className="h-3.5 w-[72px]" />
                </div>
              ) : null}

              <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3">
                <Skeleton className="h-3.5 w-6" />
                <Skeleton className="h-3.5" style={nameStyle} />
                {sectionColumn ? <Skeleton className="h-3.5 w-[90px]" /> : null}
                {Array.from({ length: dataColumns }).map((_, i) => (
                  <Skeleton key={i} className="h-3.5 flex-1" style={dataStyle} />
                ))}
                {Array.from({ length: tailColumns }).map((_, i) => (
                  <Skeleton key={i} className="h-3.5 w-[64px]" />
                ))}
                {trailingWide ? (
                  <Skeleton className="h-3.5" style={{ minWidth: 180 }} />
                ) : null}
              </div>

              {Array.from({ length: rows }).map((_, row) => (
                <div
                  key={row}
                  className="flex items-center gap-3 border-b border-border/40 px-4 py-3 last:border-0"
                >
                  <Skeleton className="h-4 w-4" />
                  <Skeleton className="h-4" style={nameStyle} />
                  {sectionColumn ? <Skeleton className="h-4 w-[90px]" /> : null}
                  {Array.from({ length: dataColumns }).map((_, col) => (
                    <Skeleton
                      key={col}
                      className="h-8 flex-1 rounded-md"
                      style={dataStyle}
                    />
                  ))}
                  {Array.from({ length: tailColumns }).map((_, col) => (
                    <Skeleton key={col} className="h-4 w-[64px]" />
                  ))}
                  {trailingWide ? (
                    <Skeleton
                      className="h-8 rounded-md"
                      style={{ minWidth: 180 }}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          {footer ? (
            <div
              className="flex flex-col items-center gap-3 border-t border-border/60 px-4 py-3 md:flex-row md:justify-between"
              data-slot="aral-grid-footer"
            >
              <Skeleton className="h-4 w-[190px]" />
              <div className="flex items-center gap-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-8 rounded-md" />
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {infoCards > 0 ? (
        <div
          className={cn(
            "mt-4 grid gap-4",
            infoCards === 2 && "md:grid-cols-2"
          )}
        >
          {Array.from({ length: infoCards }).map((_, i) => (
            <InfoCardSkeleton key={i} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Weekly attendance: `#`, Learner, Section, seven day cells, Present/Absent/
 * Excused/Attendance %, then a wide Remarks column. No pager — the sheet loads
 * the whole ARAL roster for the grade.
 */
export function AralAttendanceSkeleton() {
  return (
    <AralGridSkeleton
      stats
      banner="items"
      header="week-nav"
      nameWidth={180}
      sectionColumn
      dataColumns={7}
      dataColumnWidth={68}
      tailColumns={4}
      trailingWide
      footer={false}
    />
  );
}

/**
 * Monthly reading level: `#`, Learner, the five assessment scales, then
 * Remarks and Actions. Paginated, so it carries the roster pager.
 */
export function AralReadingLevelSkeleton() {
  return (
    <AralGridSkeleton
      stats
      header="month-nav"
      nameWidth={200}
      dataColumns={5}
      dataColumnWidth={84}
      tailColumns={2}
      footer
    />
  );
}

/** One header action pill: 36px on desktop, 44px touch height below lg. */
interface AralRouteAction {
  width: number;
}

/**
 * "Enroll to ARAL" — the one default-size button in these headers, and the one
 * an adviser sees but a Super Admin does not. Drawing it unconditionally costs a
 * Super Admin one extra pill's width in a `justify-between` row that has room
 * for it; omitting it would shortchange the adviser, who is who these sheets are
 * for. On the attendance route it is also exactly the pill that page's own inner
 * `<Suspense>` draws while the enroll lists load, so the two agree.
 */
const ACTION_ENROLL: AralRouteAction = { width: 153 };

/**
 * The page's header: the hero band (`AttendanceHero` / `AralPageHero`), then
 * the right-aligned row of cross-links. The page hides `AppShell`'s title
 * block, so this replaces it, and the sheet below starts on the row the page's
 * will.
 */
function AralPageHeaderSkeleton({ actions }: { actions: AralRouteAction[] }) {
  return (
    <div className="mb-4" data-slot="aral-header-skeleton" aria-hidden>
      <PageTitleSkeleton />
      <div className="mt-3 flex flex-wrap items-center gap-2 sm:justify-end">
        {actions.map((action, i) => (
          <Skeleton
            key={i}
            className="h-11 max-w-full rounded-lg lg:h-9"
            style={{ width: action.width }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * The gutter, the header, and the sheet — what a route's `loading.tsx`
 * draws.
 *
 * The subtree is `aria-hidden`, so the announcement has to come from here:
 * without `aria-busy` and one line of screen-reader text, a boundary that
 * replaces the whole page is silence to anyone not looking at it. Both existing
 * route boundaries pair them the same way.
 */
function AralRouteSkeleton({
  label,
  actions,
  children,
}: {
  label: string;
  actions: AralRouteAction[];
  children: ReactNode;
}) {
  return (
    <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      <AralPageHeaderSkeleton actions={actions} />
      {children}
    </div>
  );
}

/** `loading.tsx` for `/teacher/aral/[gradeId]/attendance`. */
export function AralAttendanceRouteSkeleton() {
  return (
    <AralRouteSkeleton
      label="Loading weekly attendance"
      actions={[ACTION_ENROLL]}
    >
      <AralAttendanceSkeleton />
    </AralRouteSkeleton>
  );
}

/** `loading.tsx` for `/teacher/aral/[gradeId]/reading-level`. */
export function AralReadingLevelRouteSkeleton() {
  return (
    <AralRouteSkeleton
      label="Loading monthly reading levels"
      actions={[]}
    >
      <AralReadingLevelSkeleton />
    </AralRouteSkeleton>
  );
}
