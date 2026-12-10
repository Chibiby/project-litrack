import { ListCardSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Subject Assignment while it loads: the content only, under the section's tabs. */
export default function SchoolHeadSubjectAssignmentLoading() {
  return (
    <RouteLoadingOverlay>
      <ListCardSkeleton grid items={10} />
    </RouteLoadingOverlay>
  );
}
