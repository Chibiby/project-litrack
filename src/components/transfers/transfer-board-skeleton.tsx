import { Skeleton } from "@/components/ui/skeleton";

/**
 * The placeholder for `TransferBoard`, in its frame: the totals card and the
 * tabbed candidate list on the left 7, the "Transfer history" panel on the
 * right 3. Server-safe, CSS only. Keep it in step with transfer-board.tsx.
 */
export function TransferBoardSkeleton({
  picker = false,
  rows = 8,
}: {
  /** The "School they are moving from" picker (lists that span schools). */
  picker?: boolean;
  rows?: number;
}) {
  return (
    <div aria-hidden data-slot="transfer-board-skeleton" className="grid gap-4 lg:grid-cols-10 lg:items-start">
      <div className="min-w-0 space-y-4 lg:col-span-7">
        <div className="flex min-w-0 flex-col gap-4 snow-cap rounded-lg border border-border/60 bg-card p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex shrink-0 flex-col gap-2 sm:w-48">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-11 w-16" />
            <Skeleton className="h-3 w-20" />
          </div>
          <div className="min-w-0 flex-1 rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <div className="px-1 pb-2 pt-1"><Skeleton className="h-3 w-16" /></div>
            <div className="grid grid-cols-3 gap-2">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-[6.75rem]" />
              ))}
            </div>
          </div>
        </div>
        <div className="min-w-0 space-y-3 overflow-hidden snow-cap rounded-lg border border-border/60 bg-card pb-4">
          <div className="flex h-[2.875rem] items-center gap-6 border-b border-border/70 px-3 pt-2 sm:px-4">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-4 w-20" />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 sm:px-4">
            {picker ? <Skeleton className="h-11 w-full shrink-0 sm:w-60 lg:h-9" /> : null}
            <Skeleton className="h-11 min-w-0 flex-1 basis-full sm:basis-0 lg:h-9" />
          </div>
          <div className="space-y-1 px-3 sm:px-4">
            <div className="flex items-center gap-3 py-2">
              <Skeleton className="size-4 rounded-sm" />
              <Skeleton className="h-3.5 w-16" />
            </div>
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="flex items-center gap-3 border-t border-border/40 py-2.5">
                <Skeleton className="size-4 shrink-0 rounded-sm" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-48 max-w-full" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="min-w-0 snow-cap rounded-lg border border-border/60 bg-card p-4 lg:col-span-3">
        <Skeleton className="h-5 w-36" />
        <div className="flex flex-col items-center gap-2 px-2 py-10">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-44" />
        </div>
      </div>
    </div>
  );
}
