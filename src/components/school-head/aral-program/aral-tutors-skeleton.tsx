import { Skeleton } from "@/components/ui/skeleton";

/**
 * The ARAL tutor list beside its learner preview while it loads. Server-safe,
 * CSS only. Keep it in step with aral-tutors-client.tsx.
 */
export function AralTutorsSkeleton() {
  return (
    <div
      aria-hidden
      data-slot="aral-tutors-skeleton"
      className="grid min-w-0 overflow-hidden rounded-lg border border-border/60 lg:h-[32rem] lg:grid-cols-12"
    >
      <ul className="max-h-72 min-w-0 overflow-hidden divide-y divide-border/60 border-b border-border/60 lg:col-span-4 lg:max-h-none lg:border-b-0 lg:border-r">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="flex min-h-14 flex-col justify-center gap-1.5 px-3 py-2.5">
            <Skeleton className="h-4 w-40 max-w-full" />
            <Skeleton className="h-3 w-24" />
          </li>
        ))}
      </ul>
      <div className="flex min-h-0 min-w-0 flex-col gap-4 p-4 lg:col-span-8">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-48 max-w-full" />
          </div>
          <Skeleton className="h-5 w-28 rounded-full" />
        </div>
        <div className="h-80 space-y-2 overflow-hidden sm:h-[22rem] sm:rounded-lg sm:border sm:border-border/60 sm:p-3 lg:h-auto lg:flex-1">
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
