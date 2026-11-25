import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * v2 page banner: a rounded band of soft art with the page's text over its
 * left half, and the character's head rising past the band's top edge.
 *
 * Every v2 banner PNG shares one geometry — 2172×579, with a transparent top
 * strip (rows 0–46) that only the character's head reaches into. The band,
 * rows 47–578 (532px), fills the section exactly, so the image is drawn at
 * 579/532 = 108.83% of the section's height, bottom- and right-anchored.
 *
 * Two layers of the same image make the head "pop out":
 *  1. the band, clipped by a rounded, overflow-hidden box;
 *  2. a strip 47/532 = 8.83% tall sitting directly above the section,
 *     showing only the image's top rows — the head rising past the edge.
 * Both layers anchor to the same right edge at the same height, so they line
 * up pixel for pixel.
 *
 * Below lg the hero is a fixed 15rem, so the art is exactly 261px tall and
 * 980px wide, and the caller places it by the character (`artClassName`)
 * rather than by a percentage that drifts with width. `phoneMaskClassName`
 * lets a page hide the part of the art that collides with its text on the
 * narrowest phones.
 *
 * From lg the art is zoomed 1.25× to make the character bigger without
 * changing the section's size: it is drawn at 108.83% × 1.25 = 136.04% and
 * top-anchored at -8.83%, so the head still rises exactly as far above the
 * band as before and the extra height is cropped off the bottom (clouds,
 * already under the cards that overlap the hero). The head strip stays 8.83%
 * tall, so its image is 136.04 / 8.83 = 1540.7% of the strip. Wide screens
 * fade the art's left edge into the band.
 */
export function PageHero({
  bannerSrc,
  artClassName,
  phoneMaskClassName,
  headClassName,
  className,
  contentClassName,
  topRight,
  topRightInlineOnPhone = false,
  children,
}: {
  bannerSrc: string;
  /** Right offset of the art below lg, e.g. `right-[calc(23%-272px)]`. */
  artClassName: string;
  /** `max-[439px]:[&>img]:[mask-image:…]` style classes for layer 1. */
  phoneMaskClassName?: string;
  /** Extra classes for the head strip, e.g. `max-lg:hidden` when the phone art sits inside the band. */
  headClassName?: string;
  className?: string;
  contentClassName?: string;
  /**
   * A control floated in the hero's top-right corner, over the art — e.g. the
   * advisory scope switcher. Wrapped in its own tinted, ringed surface so it
   * stays legible over the illustration; sized down and re-anchored on the
   * narrowest phones so it never overlaps the title.
   */
  topRight?: React.ReactNode;
  /**
   * Phones only: put `topRight` under the text instead of over the art, where
   * it would cover a character's face. Needs a hero whose height follows its
   * content (`h-auto`), or the control can fall outside the band.
   */
  topRightInlineOnPhone?: boolean;
  children: React.ReactNode;
}) {
  const art = (
    <Image
      src={bannerSrc}
      alt=""
      aria-hidden
      width={2172}
      height={579}
      priority
      // The art's width follows the band's height (w-auto, h-%), not the
      // viewport: about 1550px wide at lg+ and about 1000px on phones and
      // tablets. A viewport-relative size (the old "80vw") made the browser
      // fetch a 1080px file for a 1550px drawing, which looked pixelated.
      sizes="(min-width: 1024px) 1560px, 1000px"
      className={cn(
        "absolute top-auto h-[108.83%] w-auto max-w-none lg:right-0",
        artClassName
      )}
    />
  );

  // mt-2, not more: the head strip rises ~8.8% of the band above the
  // section, and the page padding above already gives it room.
  return (
    // Every banner is the Super Admin dashboard's: a bordered card at half the
    // old desktop height (9.5rem instead of 19rem). Content that needs more
    // room (stat cards, a quote) still grows the band.
    <section
      className={cn(
        "relative isolate mt-2 h-[15rem] rounded-xl border border-border/70 shadow-card lg:h-auto",
        className
      )}
    >
      {/* Layer 1: the band. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 -z-10 overflow-hidden rounded-xl bg-gradient-to-br from-aral-50 via-info-50 to-aral-100/60 dark:from-card dark:via-card dark:to-card [&>img]:bottom-0 lg:[&>img]:bottom-auto lg:[&>img]:top-[-8.83%] lg:[&>img]:h-[136.04%] lg:[&>img]:[mask-image:linear-gradient(to_right,transparent,black_22%)] dark:lg:[&>img]:[mask-image:linear-gradient(to_right,transparent,rgb(0_0_0/0.35)_30%,black_70%)] dark:[&>img]:opacity-80",
          phoneMaskClassName
        )}
      >
        {art}
      </div>
      {/* Layer 2: the head, above the band's top edge. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-full h-[8.83%] overflow-hidden [&>img]:top-0 [&>img]:h-[1232.5%] lg:[&>img]:h-[1540.7%] dark:[&>img]:opacity-80",
          headClassName
        )}
      >
        {art}
      </div>
      <div
        className={cn(
          "flex h-full flex-col justify-center px-5 py-6 lg:min-h-[9.5rem] lg:px-8 lg:py-4",
          contentClassName
        )}
      >
        {children}
      </div>
      {topRight ? (
        <div
          className={cn(
            "absolute right-3 top-3 z-20 sm:right-4 sm:top-4 lg:right-6 lg:top-6",
            topRightInlineOnPhone && "max-sm:static max-sm:z-10 max-sm:-mt-1 max-sm:px-4 max-sm:pb-4"
          )}
        >
          <div
            className={cn(
              "rounded-lg border border-border/70 bg-card/90 p-1 shadow-card backdrop-blur-md",
              topRightInlineOnPhone && "max-sm:w-fit"
            )}
          >
            {topRight}
          </div>
        </div>
      ) : null}
    </section>
  );
}

/**
 * The un-illustrated page header: eyebrow (optional) + H1 + one-line
 * description, ~100px tall. Tool pages that are opened often and read once —
 * the district admin's Schools, Announcements, Transfers, Revision access,
 * Support and Settings — use this instead of `PageHero`'s ~270px banded art,
 * which `PageHero` keeps reserved for a role's Overview/dashboard.
 */
/**
 * True when the small label above a page title says what the title already
 * says ("BOSY Report" over "BOSY Report", "End of Terms Reports" over "End of
 * Terms Reports — Grade 3"). Heroes hide such a label: it repeats the title
 * and costs a line. A label that adds context ("Management" over "Learners")
 * stays.
 */
export function eyebrowRepeatsTitle(eyebrow: string | undefined, title: string): boolean {
  if (!eyebrow) return false;
  const norm = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return norm(title).startsWith(norm(eyebrow));
}

export function CompactPageHeader({
  eyebrow,
  eyebrowIcon: EyebrowIcon,
  title,
  subtitle,
  meta,
  topRight,
}: {
  eyebrow?: string;
  eyebrowIcon?: LucideIcon;
  title: string;
  /** One line; callers should keep this short, there is no room for wrapping to matter. */
  subtitle: string;
  /** Appended to the subtitle after a separator, e.g. the admin's scope. */
  meta?: string;
  /** A control placed beside the title — page actions, pickers. */
  topRight?: React.ReactNode;
}) {
  return (
    <section className="mt-2 flex flex-col gap-3 rounded-lg border border-border/70 bg-card px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-5 sm:py-5">
      <div className="min-w-0">
        {eyebrow && !eyebrowRepeatsTitle(eyebrow, title) ? (
          <p className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 sm:text-sm">
            {EyebrowIcon ? <EyebrowIcon className="size-3.5 shrink-0 sm:size-4" aria-hidden /> : null}
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-2xl">
          {title}
        </h1>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">
          {subtitle}
          {meta ? ` · ${meta}` : ""}
        </p>
      </div>
      {topRight ? <div className="shrink-0">{topRight}</div> : null}
    </section>
  );
}
