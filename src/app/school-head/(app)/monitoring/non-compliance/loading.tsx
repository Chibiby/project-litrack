import { TeacherTasksBoardSkeleton } from "@/components/school-head/teacher-tasks/teacher-tasks-board-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content only: the Compliance layout keeps the hero, stat groups and tabs on screen. */
export default function MonitoringNonComplianceLoading() {
  return (
    <RouteLoadingOverlay>
      <TeacherTasksBoardSkeleton tasks={5} />
    </RouteLoadingOverlay>
  );
}
