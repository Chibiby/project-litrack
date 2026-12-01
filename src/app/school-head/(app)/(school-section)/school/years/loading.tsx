import { ListCardSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** School Year while it loads: the content only, under the section's tabs. */
export default function SchoolYearsLoading() {
  return (
    <RouteLoadingOverlay>
      <ListCardSkeleton items={3} />
    </RouteLoadingOverlay>
  );
}
