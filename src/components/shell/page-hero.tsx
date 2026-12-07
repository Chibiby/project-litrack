import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { PageBreadcrumb } from "@/components/shell/page-breadcrumb";

/**
 * The page header: the page's breadcrumb, title and description as plain text
 * on the page, the same as the Reports title (owner 2026-12-07: no card behind
 * any page title). The art props (`bannerSrc`, `artClassName`,
 * `phoneMaskClassName`, `headClassName`) and `contentClassName` are still
 * accepted so callers keep compiling, but nothing is drawn from them.
 */
export function PageHero({
  className,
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
  /** Ignored: the header has no card to pad. */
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
      <section className={cn("relative", className)}>{children}</section>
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
      <section>
        <PageBreadcrumb current={title} />
        <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
      </section>
      {topRight ? <div className="mt-3 flex flex-wrap justify-end gap-2">{topRight}</div> : null}
    </>
  );
}
