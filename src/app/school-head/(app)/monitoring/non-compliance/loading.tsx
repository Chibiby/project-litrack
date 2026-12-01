import { MetricsGridSkeleton, TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content only: the Compliance layout keeps the hero, stat groups and tabs on screen. */
export default function MonitoringNonComplianceLoading() {
  return (
    <RouteLoadingOverlay>
      <div className="space-y-4">
        <MetricsGridSkeleton className="mb-0" count={6} />
        <TableSectionSkeleton rows={8} columns={7} />
      </div>
    </RouteLoadingOverlay>
  );
}
