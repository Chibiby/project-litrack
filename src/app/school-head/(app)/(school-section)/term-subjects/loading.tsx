import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** End-of-Term Subjects while it loads: the content only, under the section's tabs. */
export default function SchoolHeadTermSubjectsLoading() {
  return (
    <RouteLoadingOverlay>
      <TableSectionSkeleton rows={6} columns={3} />
    </RouteLoadingOverlay>
  );
}
