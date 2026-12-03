import { TableSectionSkeleton } from "@/legacy/components/loading";
import { SchoolHeadPageSkeleton } from "@/legacy/components/school-head/page-skeleton";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";

/**
 * Content-slot skeleton for the audit table. Column count matches the four
 * rendered columns; sidebar stays mounted in RoleShell.
 */
export default function Loading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton>
        <TableSectionSkeleton rows={10} columns={4} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
