import { Skeleton } from "@/components/ui/skeleton";
import { ReportsHubSkeleton } from "@/components/reports/reports-hub-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/**
 * Content slot only: RoleShell's sidebar and header stay mounted across a
 * soft nav. Draws the page title block (breadcrumb, "Reports", subtitle),
 * then the reports hub, the same things the page paints first.
 */
export default function TeacherReportsLoading() {
  return (
    <RouteLoadingOverlay>
      <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading reports</span>
        <div aria-hidden className="mb-4 lg:mb-6">
          <Skeleton className="h-4 w-36 sm:h-5" />
          <Skeleton className="mt-1 h-7 w-28 lg:h-8" />
          <Skeleton className="mt-0.5 h-4 w-52 sm:h-5" />
        </div>
        <ReportsHubSkeleton />
      </div>
    </RouteLoadingOverlay>
  );
}
