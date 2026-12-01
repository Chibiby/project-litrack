import { AralAttendanceRouteSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** All-grades Weekly Attendance: the same sheet shape as the per-grade page. */
export default function TeacherAralAllGradesAttendanceLoading() {
  return (
    <RouteLoadingOverlay>
      <AralAttendanceRouteSkeleton />
    </RouteLoadingOverlay>
  );
}
