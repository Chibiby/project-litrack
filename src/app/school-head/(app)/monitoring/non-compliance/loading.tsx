import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content only: the Compliance layout keeps the hero, stat groups and tabs on screen. */
export default function MonitoringNonComplianceLoading() {
  return (
    <RouteLoadingOverlay>
      <div className="-mx-3 -mb-3 border-t border-border/60 sm:-mx-4 sm:-mb-4">
        <TableSectionSkeleton bare rows={8} columns={7} />
      </div>
    </RouteLoadingOverlay>
  );
}
