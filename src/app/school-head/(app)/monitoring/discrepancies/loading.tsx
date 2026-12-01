import { DiscrepancyListSkeleton } from "@/components/school-head/monitoring/discrepancy-list-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content only: the Compliance layout keeps the hero, stat groups and tabs on screen. */
export default function MonitoringDiscrepanciesLoading() {
  return (
    <RouteLoadingOverlay>
      <DiscrepancyListSkeleton />
    </RouteLoadingOverlay>
  );
}
