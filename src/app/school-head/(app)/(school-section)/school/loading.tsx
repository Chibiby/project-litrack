import { ListCardSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/**
 * Grade and Section while it loads. The School section layout keeps the hero,
 * stat groups and tabs on screen, so this draws the content only.
 */
export default function SchoolWorkspaceLoading() {
  return (
    <RouteLoadingOverlay>
      <ListCardSkeleton grid items={6} />
    </RouteLoadingOverlay>
  );
}
