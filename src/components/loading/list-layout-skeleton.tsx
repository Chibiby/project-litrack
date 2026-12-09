import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * The placeholder for `ListLayout` (src/components/admin/management/list-layout.tsx),
 * in its exact frame: a card with the tab strip, the search row with the
 * page nav, then the table; beside it from `lg`, the "Preview" panel in its
 * empty state. Server-safe, CSS only. Keep the two in step: a list that
 * loads into a different shape than its skeleton jumps on arrival.
 */
export function ListLayoutSkeleton({
  tabs = 4,
  rows = 10,
  columns = 4,
  preview = true,
  className,
}: {
  /** Tabs in the strip; 0 for a list with no tabs. */
  tabs?: number;
  rows?: number;
  columns?: number;
  /** The side "Preview" panel, from `lg`. */
  preview?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      data-slot="list-layout-skeleton"
      className={cn(preview && "grid gap-4 lg:grid-cols-10 lg:items-start", className)}
    >
      <div
        className={cn(
          "min-w-0 space-y-3 overflow-hidden snow-cap rounded-lg border border-border/60 bg-card pb-1",
          preview && "lg:col-span-7"
        )}
      >
        {tabs > 0 ? (
          <div className="flex h-11 items-center gap-6 border-b border-border/70 px-3 sm:px-4">
            {Array.from({ length: tabs }, (_, i) => (
              <Skeleton key={i} className="h-4 w-20" />
            ))}
          </div>
        ) : null}
        <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-3 sm:px-4", tabs > 0 ? "pt-2" : "pt-4")}>
          <Skeleton className="h-9 min-w-0 flex-1 basis-full sm:basis-0" />
          <Skeleton className="ml-auto h-9 w-40" />
        </div>
        {/* Same floor as ListLayout's table area, so a short list lands without a jump. */}
        <div className="min-h-[32rem] px-1 sm:px-2">
          <div className="flex gap-3 border-b border-border/60 px-3 py-3">
            {Array.from({ length: columns }, (_, i) => (
              <Skeleton key={i} className={cn("h-3.5 min-w-[60px] flex-1", i === 0 && "flex-[2]")} />
            ))}
          </div>
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className="flex h-12 items-center gap-3 border-b border-border/40 px-3 last:border-0">
              {Array.from({ length: columns }, (_, col) => (
                <Skeleton key={col} className={cn("h-4 min-w-[60px] flex-1", col === 0 && "flex-[2]")} />
              ))}
            </div>
          ))}
        </div>
      </div>
      {preview ? <ListPreviewSkeleton /> : null}
    </div>
  );
}

/** `ListSidePanel`'s empty "Preview" card, for the 3 of a 7/3 list grid. Desktop only, as the panel is. */
export function ListPreviewSkeleton() {
  return (
    <div
      aria-hidden
      className="hidden min-w-0 snow-cap rounded-lg border border-border/60 bg-card p-4 lg:col-span-3 lg:block"
    >
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Preview</p>
      <div className="flex flex-col items-center gap-2 px-2 py-12">
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3 w-44" />
      </div>
    </div>
  );
}
