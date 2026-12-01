import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content only: the Compliance layout keeps the hero, stat groups and tabs on screen. */
export default function MonitoringDiscrepanciesLoading() {
  return (
    <RouteLoadingOverlay>
      <TableSectionSkeleton rows={8} columns={3} />
    </RouteLoadingOverlay>
  );
}
