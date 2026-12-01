import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { TermsReportBodySkeleton } from "@/components/terms/terms-report-skeleton";

/**
 * Kindergarten Checklist while it loads: the content only. The School section
 * layout keeps the hero, stat groups and tabs on screen.
 */
export default function SchoolHeadKinderChecklistLoading() {
  return (
    <RouteLoadingOverlay>
      <TermsReportBodySkeleton />
    </RouteLoadingOverlay>
  );
}
