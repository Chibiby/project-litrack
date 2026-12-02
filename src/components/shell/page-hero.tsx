import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageBreadcrumb } from "@/components/shell/page-breadcrumb";

/**
 * The page banner: a liquid glass card with the page's breadcrumb, title and
 * description (owner 2026-12-03: no banner art on any page). The art props
 * (`bannerSrc`, `artClassName`, `phoneMaskClassName`, `headClassName`) are
 * still accepted so callers keep compiling, but nothing is drawn from them.
 */
export function PageHero({
  className,
  contentClassName,
  topRight,
  children,
}: {
  /** Ignored: banners carry no art. */
  bannerSrc?: string;
  /** Ignored: banners carry no art. */
  artClassName?: string;
  /** Ignored: banners carry no art. */
  phoneMaskClassName?: string;
  /** Ignored: banners carry no art. */
  headClassName?: string;
  className?: string;
  contentClassName?: string;
  /**
   * Page actions and pickers (e.g. the advisory scope switcher). Rendered in a
   * right-aligned row under the banner (owner decision 2026-11-27: banners
   * hold no buttons).
   */
  topRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <section className={cn("liquid-glass relative mt-2 rounded-xl", className)}>
        <div
          className={cn(
            "flex h-full flex-col justify-center px-5 py-5 lg:px-8 lg:py-6",
            contentClassName,
            // Callers still pass the 9.5rem floor the art needed; without art the
            // card hugs its text.
            "lg:min-h-0"
          )}
        >
          {children}
        </div>
      </section>
      {topRight ? <div className="mt-3 flex flex-wrap justify-end gap-2">{topRight}</div> : null}
    </>
  );
}

/**
 * The un-illustrated page header: H1 + one-line description, ~100px tall. Tool pages that are opened often and read once —
 * the district admin's Schools, Announcements, Transfers, Revision access,
 * Support and Settings — use this instead of `PageHero`'s ~270px banded art,
 * which `PageHero` keeps reserved for a role's Overview/dashboard.
 */
export function CompactPageHeader({
  title,
  subtitle,
  topRight,
}: {
  /** Not shown (owner decision 2026-11-27: no label above the title). */
  eyebrow?: string;
  eyebrowIcon?: LucideIcon;
  title: string;
  /** One line; callers should keep this short, there is no room for wrapping to matter. */
  subtitle: React.ReactNode;
  /** Not shown (owner decision 2026-11-27: no extra line under the description). */
  meta?: string;
  /** Page actions and pickers, in a right-aligned row under the header. */
  topRight?: React.ReactNode;
}) {
  return (
    <>
      <section className="mt-2 rounded-lg border border-border/70 bg-card px-4 py-4 sm:px-5 sm:py-5">
        <PageBreadcrumb current={title} />
        <h1 className="text-xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-2xl">{title}</h1>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">{subtitle}</p>
      </section>
      {topRight ? <div className="mt-3 flex flex-wrap justify-end gap-2">{topRight}</div> : null}
    </>
  );
}
