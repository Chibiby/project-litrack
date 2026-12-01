import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

/** A settings card with its heading and description, then a block at the loaded body height. */
function SettingCardSkeleton({ className }: { className: string }) {
  return (
    <Surface className={`space-y-3 rounded-lg p-6 ${className}`}>
      <Skeleton className="h-6 w-44" />
      <Skeleton className="h-4 w-full max-w-xs" />
      <Skeleton className="mt-4 h-11 w-full lg:h-9" />
    </Surface>
  );
}

/**
 * Report submissions while it loads: the Submission windows card (school and
 * year pickers, the note, three term cards, Save), the three lock cards in two
 * columns, then the Revision access heading and its card. Server-safe.
 */
export function SubmissionsConsoleSkeleton() {
  return (
    <div aria-hidden className="min-w-0 space-y-6" data-slot="submissions-skeleton">
      <Surface className="rounded-lg">
        <div className="space-y-1.5 p-4 sm:p-6">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-5 w-full max-w-md" />
        </div>
        <div className="space-y-5 p-4 pt-0 sm:p-6 sm:pt-0">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="h-[4.5rem] space-y-2">
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-11 w-full lg:h-9" />
              </div>
            ))}
          </div>
          <Skeleton className="h-11 w-full rounded-lg" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-[23.375rem] rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-11 w-48 lg:h-9" />
        </div>
      </Surface>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SettingCardSkeleton className="h-[15.375rem]" />
        <SettingCardSkeleton className="h-[14.375rem]" />
        <SettingCardSkeleton className="h-[10.375rem]" />
      </div>
      <div className="space-y-3">
        <div>
          <Skeleton className="h-7 w-40" />
          <Skeleton className="mt-0.5 h-5 w-full max-w-md" />
        </div>
        <Skeleton className="h-[50.6875rem] rounded-lg" />
      </div>
    </div>
  );
}
