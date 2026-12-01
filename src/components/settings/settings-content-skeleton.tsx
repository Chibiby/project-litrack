import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/**
 * A settings page while it loads: two form cards beside the Settings card.
 * The settings layout keeps the hero and that card on screen, so this draws
 * only the content.
 */
export function SettingsContentSkeleton() {
  return (
    <RouteLoadingOverlay>
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-2" aria-hidden>
        {Array.from({ length: 2 }).map((_, i) => (
          <Surface key={i} className="space-y-4 rounded-lg p-5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-2/3" />
          </Surface>
        ))}
      </div>
    </RouteLoadingOverlay>
  );
}
