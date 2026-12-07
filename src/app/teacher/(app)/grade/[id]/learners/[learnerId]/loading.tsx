import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** The page's cards, top to bottom, at their loaded heights. */
const CARD_HEIGHTS = [
  "h-[17.375rem]", // Section A — Profile
  "h-[19.625rem]", // Section B — Attendance & schooling
  "h-[9.125rem]", // Enrollment history
  "h-[19.625rem]", // Attendance history
  "h-[20.125rem]", // Reading-level history
];

/**
 * Content slot only: RoleShell's sidebar and header stay mounted across a
 * soft nav. Draws the learner's title block, the Back / Edit / Remove row,
 * then the profile and history cards, the same things the page paints first.
 */
export default function TeacherLearnerDetailLoading() {
  return (
    <RouteLoadingOverlay>
      <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading learner</span>
        <div aria-hidden data-slot="learner-detail-skeleton">
          <div className="mb-4 lg:mb-6">
            <Skeleton className="h-4 w-48 sm:h-5" />
            <Skeleton className="mt-1 h-7 w-64 max-w-full lg:h-8" />
            <Skeleton className="mt-0.5 h-4 w-24 sm:h-5" />
          </div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-9 w-40" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-20" />
              <Skeleton className="h-9 w-24" />
            </div>
          </div>
          <div className="space-y-6">
            {CARD_HEIGHTS.map((h, i) => (
              <Surface key={i} className={`space-y-4 overflow-hidden rounded-lg p-6 ${h}`}>
                <Skeleton className="h-5 w-48" />
                <div className="grid gap-4 sm:grid-cols-2">
                  {Array.from({ length: 4 }, (_, j) => (
                    <div key={j} className="space-y-1.5">
                      <Skeleton className="h-3.5 w-24" />
                      <Skeleton className="h-4 w-40" />
                    </div>
                  ))}
                </div>
              </Surface>
            ))}
          </div>
        </div>
      </div>
    </RouteLoadingOverlay>
  );
}
