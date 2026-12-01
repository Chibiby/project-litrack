import { ReportsHubSkeleton } from "@/components/reports/reports-hub-skeleton";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/**
 * Content-slot skeleton for reports. Sidebar stays mounted in RoleShell;
 * avoids flashing the school-head dashboard skeleton on soft-nav.
 */
export default function SchoolHeadReportsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton>
        <ReportsHubSkeleton />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
