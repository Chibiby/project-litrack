import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

/**
 * The placeholder for `TermSubjectDefaultsBody`: the grade's subject card
 * (header, the subject rows, the "Add a default subject" form), then the
 * collapsed "Archived default subjects" bar. Server-safe, CSS only. Keep it in
 * step with term-subject-defaults-manager.tsx.
 */
export function TermSubjectDefaultsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div aria-hidden data-slot="term-subject-defaults-skeleton" className="space-y-6">
      <Surface className="rounded-lg">
        <div className="space-y-0.5 border-b border-border/60 px-5 py-4">
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="space-y-4 p-5">
          <div className="space-y-2">
            {Array.from({ length: rows }, (_, i) => (
              <div
                key={i}
                className="flex items-center gap-2 rounded-md border border-border/80 px-3 py-2"
              >
                <Skeleton className="size-11 lg:size-8" />
                <Skeleton className="size-11 lg:size-8" />
                <Skeleton className="h-11 flex-1 lg:h-9" />
                <Skeleton className="h-11 w-28 lg:h-9" />
                <Skeleton className="h-11 w-20 lg:h-9" />
              </div>
            ))}
          </div>
          <div className="flex items-end gap-2 border-t border-border/60 pt-4">
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-11 w-full" />
            </div>
            <Skeleton className="h-11 w-32 lg:h-9" />
          </div>
        </div>
      </Surface>
      <Surface className="flex items-center justify-between rounded-lg px-5 py-2.5">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="size-4" />
      </Surface>
    </div>
  );
}
