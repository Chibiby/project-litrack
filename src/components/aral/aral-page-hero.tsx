import type { LucideIcon } from "lucide-react";
import { PageHero } from "@/components/shell/page-hero";
import { PageBreadcrumb } from "@/components/shell/page-breadcrumb";

/**
 * The shared v2 ARAL banner: same learner art, same art placement/masking and
 * responsive text widths on every ARAL page, only the eyebrow icon/text,
 * title, and subtitle change. `AttendanceHero` is a thin wrapper over this.
 */
export function AralPageHero({
  title,
  subtitle,
}: {
  /** Not shown (owner decision 2026-11-27: banners carry no label above the title). */
  eyebrow?: string;
  eyebrowIcon?: LucideIcon;
  title: string;
  subtitle: string;
  /** Not shown (owner decision 2026-11-27: no extra text under the description). */
  description?: string;
}) {
  return (
    <PageHero
      bannerSrc="/brand/banner-learner.webp"
      className="h-auto"
      artClassName="max-sm:!h-[140px] max-sm:right-[-112px] sm:right-[min(0px,calc(50%-375px))] lg:right-[min(0px,calc(100%-1291px))]"
      phoneMaskClassName="max-sm:[&>img]:[mask-image:linear-gradient(to_right,transparent_45%,black_56%)] sm:max-lg:[&>img]:[mask-image:linear-gradient(to_right,transparent_30%,black_45%)]"
      headClassName="max-lg:hidden"
      contentClassName="justify-start gap-0 px-4 py-4 sm:px-5 sm:py-6 lg:min-h-[9.5rem] lg:justify-center lg:py-4 lg:px-8"
    >
      <div className="relative z-10">
        <PageBreadcrumb current={title} className="max-w-[52%] sm:max-w-[55%] lg:max-w-[46%]" />
        <h1 className="max-w-[52%] text-balance text-[1.1875rem] font-extrabold leading-tight tracking-tight text-slate-950 dark:text-white sm:max-w-[55%] sm:text-3xl lg:max-w-[46%] lg:text-4xl">
          {title}
        </h1>
        <p className="mt-1 max-w-[52%] text-xs leading-snug text-slate-600 dark:text-slate-300 sm:max-w-[48%] sm:text-sm lg:max-w-[46%] lg:text-lg">
          {subtitle}
        </p>
      </div>
    </PageHero>
  );
}
