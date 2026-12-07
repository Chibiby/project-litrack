import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * The first paint of a page's plain title (owner 2026-12-07: every page title
 * is breadcrumb, title and one line, with no card): three bars the size of
 * `PageHero` / `CompactPageHeader` / the shell's title block.
 */
export function PageTitleSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden data-slot="hero-skeleton" className={cn("w-full", className)}>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-1.5 h-7 w-52 sm:h-8" />
      <Skeleton className="mt-1.5 h-4 w-72 max-w-full" />
    </div>
  );
}
