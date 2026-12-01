import { STAT_GRID } from "@/components/dashboard/teacher/stat-cards";
import type { LucideIcon } from "lucide-react";
import { CompactPageHeader, PageHero } from "@/components/shell/page-hero";
import { cn } from "@/lib/utils";
import { PageBreadcrumb } from "@/components/shell/page-breadcrumb";

/**
 * The School Head hero: thin wrapper over `PageHero`, the same relationship
 * `AralPageHero`, `TermsReportHero` and `KinderChecklistHero` already have to
 * it. Art placement and text column caps are copied verbatim from
 * `AralPageHero` (spec `docs/school-head-ui-rework.md` section 1.4); the
 * optional `meta` line and `stats` grid are copied from
 * `KinderChecklistHero`.
 *
 * Defaults to learner art — per the spec's one-line rule, only the dashboard,
 * Settings and the profiling wizard pass person art (`teacherBannerSrc`);
 * every other School Head page uses this default.
 */
export function SchoolHeadHero({
  title,
  subtitle,
  bannerSrc = "/brand/banner-learner.webp",
  topRight,
  stats,
  variant = "illustrated",
}: {
  /** Not shown (owner decision 2026-11-27: banners carry no label above the title). */
  eyebrow?: string;
  eyebrowIcon?: LucideIcon;
  title: string;
  subtitle: React.ReactNode;
  /** Not shown (owner decision 2026-11-27: no extra line under the description). */
  meta?: string;
  /** Person art for the three personal pages; defaults to learner art. */
  bannerSrc?: string;
  /** Page actions and pickers, in a row under the banner (never over the art). */
  topRight?: React.ReactNode;
  /** Two or three compact StatCards inside the band, as KinderChecklistHero does. */
  stats?: React.ReactNode;
  /**
   * `"illustrated"` (default): the banded art hero every existing caller
   * keeps. `"compact"`: `CompactPageHeader` instead — eyebrow + H1 + one line,
   * no art, ~100px. `stats` is ignored in this variant: a tool page dense
   * enough to need stat tiles belongs in the illustrated hero, not this one.
   */
  variant?: "illustrated" | "compact";
}) {
  if (variant === "compact") {
    return (
      <CompactPageHeader title={title} subtitle={subtitle} topRight={topRight} />
    );
  }

  return (
    <PageHero
      bannerSrc={bannerSrc}
      className="h-auto"
      topRight={topRight}
      artClassName={cn(
        "sm:right-[min(0px,calc(50%-375px))] lg:right-[min(0px,calc(100%-1291px))]",
        "max-sm:!h-[140px] max-sm:right-[-112px]",
        // Stat tiles make the band tall; below lg the art keeps the height it
        // has without them instead of scaling up behind the title.
        stats && "sm:max-lg:!h-[10.5rem]"
      )}
      // Phones: with stat tiles in the band the hero grows tall, and
      // bottom-anchored art would land beside a tile; pin it to the top, next
      // to the title, instead.
      // Pinned to the top, the art's bottom edge would show as a hard line
      // across the band, so a second mask fades it out (intersected with the
      // left-edge fade).
      phoneMaskClassName={
        stats
          ? "max-sm:[&>img]:[mask-image:linear-gradient(to_right,transparent_45%,black_56%),linear-gradient(to_bottom,black_70%,transparent)] sm:max-lg:[&>img]:[mask-image:linear-gradient(to_right,transparent_30%,black_45%),linear-gradient(to_bottom,black_70%,transparent)] max-lg:[&>img]:[mask-composite:intersect] max-lg:[&>img]:!bottom-auto max-lg:[&>img]:top-0 lg:[&>img]:!top-0 lg:[&>img]:!h-[20rem] lg:[&>img]:[mask-image:linear-gradient(to_right,transparent,black_22%),linear-gradient(to_bottom,black_75%,transparent)] lg:[&>img]:[mask-composite:intersect]"
          : "max-sm:[&>img]:[mask-image:linear-gradient(to_right,transparent_45%,black_56%)] sm:max-lg:[&>img]:[mask-image:linear-gradient(to_right,transparent_30%,black_45%)]"
      }
      // Desktop: with stat tiles the band is tall, and the art (sized to the
      // band) would grow until its doodle sat under the description. It keeps
      // a fixed 20rem from the top instead, fading out at the bottom, and the
      // head strip above the band (sized for the zoomed art) is left out.
      headClassName={stats ? "hidden" : "max-lg:hidden"}
      contentClassName="justify-start gap-0 px-4 py-4 sm:px-5 sm:py-6 lg:min-h-[9.5rem] lg:justify-center lg:py-4 lg:px-8"
    >
      {/* Phones: with stat tiles below, the text block is at least as tall as
          the art pinned beside it, so no tile lands on the characters. */}
      <div className={cn("relative z-10", stats && "max-sm:min-h-[7.5rem]")}>
        <PageBreadcrumb current={title} className="max-w-[52%] sm:max-w-[48%] lg:max-w-[46%]" />
        <h1 className="max-w-[52%] text-balance text-[1.1875rem] font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white sm:max-w-[48%] sm:text-3xl lg:max-w-[46%] lg:text-4xl">
          {title}
        </h1>
        <p className="mt-1 max-w-[52%] text-xs leading-snug text-slate-600 dark:text-slate-300 sm:max-w-[48%] sm:text-sm lg:max-w-[46%] lg:text-lg">
          {subtitle}
        </p>
      </div>
      {stats ? (
        <div className={cn(STAT_GRID, "mt-3 max-w-full sm:mt-4 lg:max-w-[46rem]")}>
          {stats}
        </div>
      ) : null}
    </PageHero>
  );
}
