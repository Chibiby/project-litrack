import { TableSectionSkeleton } from "@/components/loading";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

/**
 * The district Schools list while it loads: the search and status filter,
 * the "Showing" line, then the table, in the list's own card. Server-safe.
 */
export function DistrictSchoolsSkeleton() {
  return (
    <Surface aria-hidden className="min-w-0 space-y-4 rounded-lg p-4 sm:p-5 lg:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-11 w-full sm:w-96 lg:h-9" />
        <Skeleton className="h-11 w-full sm:w-36 lg:h-9" />
      </div>
      <Skeleton className="h-5 w-48" />
      <TableSectionSkeleton bare showToolbar={false} rows={8} columns={5} />
    </Surface>
  );
}

/**
 * The announcement composer while it loads: its header (title and a two-line
 * note), then Title, Message and audience fields over the Send button, at the
 * form's loaded height. Server-safe.
 */
export function ComposeCardSkeleton() {
  return (
    <Surface aria-hidden className="rounded-lg">
      <div className="border-b border-border/60 px-4 py-4 sm:px-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="mt-0.5 h-10 w-full max-w-sm" />
      </div>
      <div className="space-y-5 p-4 sm:p-5 lg:h-[29.375rem]">
        <div className="space-y-2">
          <Skeleton className="h-4 w-12" />
          <Skeleton className="h-11 w-full lg:h-9" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-40 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-11 w-full lg:h-9" />
        </div>
        <Skeleton className="h-11 w-40 lg:h-9" />
      </div>
    </Surface>
  );
}
