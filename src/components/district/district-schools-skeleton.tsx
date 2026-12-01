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
