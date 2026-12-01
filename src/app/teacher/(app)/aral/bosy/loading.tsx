import { AralReportRouteSkeleton } from "@/components/aral/aral-report-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content-slot only — RoleShell sidebar stays mounted during soft nav. Mirrors the page's hero, cards, note, toolbar and table. */
export default function TeacherAralBosyLoading() {
  return (
    <RouteLoadingOverlay>
      <AralReportRouteSkeleton columns={7} />
    </RouteLoadingOverlay>
  );
}
