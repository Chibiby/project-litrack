import { cn } from "@/lib/utils";
import { FileCheck2, FileText, GraduationCap, Info, Users } from "lucide-react";
import { PageHero } from "@/components/shell/page-hero";
import { StatCard, STAT_GRID } from "@/components/dashboard/teacher/stat-cards";
import { PageBreadcrumb } from "@/components/shell/page-breadcrumb";

export interface KinderChecklistHeroProps {
  title: string;
  /** The line directly under the title — on this page always the grade level, "Kindergarten". */
  subtitle: string;
  /** Not shown (owner decision 2026-11-27: no extra line under the description). */
  meta?: string;
  /** The resolved Kindergarten advisory's section name, or `null` before one is chosen (spec section 4's "unspecified" state). */
  advisoryLabel: string | null;
  /** The open learner's full name, or `null` when the roster is empty (the page opens on the roster's first learner by default). */
  learnerName: string | null;
  /** The open learner's 1-based position in the roster, or `null` when there is no open learner. */
  learnerPosition?: number | null;
  /** The roster's size, paired with `learnerPosition` for the "N of M" hint. */
  learnerCount?: number;
  /** How many of the 62 competencies have at least one rating, per `countTouchedCompetencies` (spec section 9). */
  touched: number;
  total: number;
  pct: number;
  /**
   * The advisory switcher, floated in the hero's top-right corner — the same
   * placement the numeric End of Terms page uses (`TermsAdvisoryHeroControl`).
   * Omitted entirely when the teacher holds only one Kindergarten advisory,
   * since there is nothing to switch.
   */
  topRight?: React.ReactNode;
  /**
   * No banner, title or art: the switcher and the three stat cards only. For
   * the School Head's School section, whose shared hero already names the page.
   */
  bare?: boolean;
}

/**
 * The Kindergarten checklist banner: thin wrapper over `PageHero`, the same
 * relationship `AralPageHero`/`AttendanceHero` already have to it. Three
 * `StatCard`s only — Advisory, Learner, Progress — no term dropdown, because
 * all three terms are columns in the grid below, not a page-level filter.
 */
export function KinderChecklistHero({
  title,
  subtitle,
  advisoryLabel,
  learnerName,
  learnerPosition,
  learnerCount,
  touched,
  total,
  pct,
  topRight,
  bare = false,
}: KinderChecklistHeroProps) {
  const stats = (className: string) => (
    <div className={cn(STAT_GRID, className)}>
      <StatCard
        title="Advisory"
        value={advisoryLabel ?? "Not chosen"}
        hint="Kindergarten section"
        icon={GraduationCap}
        tone="violet"
        denseOnPhone
        valueClassName="text-xl sm:text-2xl"
      />
      <StatCard
        title="Learner"
        value={learnerName ?? "None selected"}
        hint={
          learnerPosition && learnerCount
            ? `${learnerPosition} of ${learnerCount}`
            : "Currently open checklist"
        }
        icon={Users}
        tone="primary"
        denseOnPhone
        valueClassName="text-xl sm:text-2xl"
      />
      <StatCard
        title="Progress"
        value={`${touched} / ${total}`}
        hint="Competencies rated"
        icon={FileCheck2}
        tone="emerald"
        denseOnPhone
        progress={pct}
        progressLabel={`${touched} of ${total} competencies rated`}
      />
    </div>
  );

  if (bare) {
    return (
      <>
        {topRight ? <div className="flex flex-wrap justify-end gap-2">{topRight}</div> : null}
        {stats("mt-3")}
        <KinderLanguageNote />
      </>
    );
  }

  return (
    <>
      <PageHero
        bannerSrc="/brand/banner-learner.webp"
        className="h-auto"
        topRight={topRight}
        artClassName="max-sm:!h-[160px] max-sm:right-[-118px] sm:h-[75%] sm:max-lg:!h-[10.5rem] sm:right-[min(0px,calc(50%-338px))] lg:right-[min(0px,calc(100%-1291px))]"
        phoneMaskClassName="max-sm:[&>img]:[mask-image:linear-gradient(to_right,transparent_40%,black_53%)] sm:max-lg:[&>img]:[mask-image:linear-gradient(to_right,transparent_30%,black_45%),linear-gradient(to_bottom,black_70%,transparent)] sm:max-lg:[&>img]:[mask-composite:intersect] sm:max-lg:[&>img]:!bottom-auto sm:max-lg:[&>img]:top-0 lg:[&>img]:!top-0 lg:[&>img]:!h-[20rem] lg:[&>img]:[mask-image:linear-gradient(to_right,transparent,black_22%),linear-gradient(to_bottom,black_75%,transparent)] lg:[&>img]:[mask-composite:intersect]"
        // The stat tiles make the band tall; the art keeps a fixed 20rem on
        // desktop rather than growing under the title, so the head strip
        // above the band (sized for the zoomed art) is left out.
        headClassName="hidden"
        contentClassName="justify-start gap-0 px-4 py-4 sm:px-5 sm:py-6 lg:min-h-[9.5rem] lg:justify-center lg:py-4 lg:px-8"
      >
        <PageBreadcrumb current={title} className="max-w-[60%] sm:max-w-[45%] lg:max-w-[46%]" />
        <h1 className="max-w-[60%] text-balance text-[1.1875rem] font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white sm:max-w-[45%] sm:text-3xl lg:max-w-[46%] lg:text-4xl">
          {/* Non-breaking hyphens: "End-of-Term" never splits across lines. */}
          {title.replace(/-/g, "\u2011")}
        </h1>
        <p className="mt-1 flex max-w-[56%] items-center gap-1.5 text-sm font-semibold leading-snug text-slate-700 dark:text-slate-200 sm:max-w-[55%] sm:gap-2 sm:text-base lg:max-w-[46%] lg:text-lg">
          <FileText className="size-3.5 shrink-0 sm:size-4" aria-hidden />
          {subtitle}
        </p>

        {stats("mt-3 max-w-full sm:mt-4 lg:max-w-[46rem]")}
      </PageHero>
      <KinderLanguageNote />
    </>
  );
}

/**
 * The one Filipino-related line in the whole feature (spec owner decision 1):
 * its own info strip under the banner, not inside the hero, where it sat over
 * the artwork and could not be read.
 */
function KinderLanguageNote() {
  return (
    <p className="mt-3 flex items-start gap-2 rounded-md border border-border/80 bg-muted/40 px-3 py-2 text-xs leading-snug text-muted-foreground sm:text-sm">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      Terms 1 and 2 are evaluated in Filipino; Term 3 is evaluated in English.
    </p>
  );
}
