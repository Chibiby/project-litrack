import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { cn } from "@/lib/utils";

/**
 * A route's busy state for a page that is a title block (breadcrumb, title,
 * subtitle) over a column of cards — Page Test Lab, Database. Owns the gutter,
 * because `loading.tsx` replaces the page whole.
 *
 * `cards` is each card's loaded height class, top to bottom; draw the cards
 * the first screen shows, not every one.
 */
export function TitledCardStackSkeleton({
  label,
  cards,
  className,
  tightTitle = false,
}: {
  /** Screen-reader text, e.g. "Loading Database". */
  label: string;
  cards: string[];
  /** Width cap for the card column, e.g. `max-w-3xl`. */
  className?: string;
  /**
   * The page draws its own header (`mb-4` at every width, subtitle `mt-1`)
   * instead of AppShell's title block (`lg:mb-6`, subtitle `mt-0.5`).
   */
  tightTitle?: boolean;
}) {
  return (
    <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden data-slot="titled-card-stack-skeleton">
        <div className={tightTitle ? "mb-4" : "mb-4 lg:mb-6"}>
          <Skeleton className="h-4 w-56 sm:h-5" />
          <Skeleton className="mt-1 h-7 w-44 lg:h-8" />
          <Skeleton className={cn("h-4 w-60 sm:h-5", tightTitle ? "mt-1" : "mt-0.5")} />
        </div>
        <div className={cn("space-y-6", className)}>
          {cards.map((h, i) => (
            <Surface key={i} className={cn("space-y-3 overflow-hidden rounded-lg p-6", h)}>
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-3/4" />
            </Surface>
          ))}
        </div>
      </div>
    </div>
  );
}
