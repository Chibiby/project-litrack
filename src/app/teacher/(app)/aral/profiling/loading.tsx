import { ProfilingRouteSkeleton } from "@/components/aral/profiling-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content slot only: RoleShell's sidebar and header stay mounted across a soft nav. */
export default function TeacherAralProfilingLoading() {
  return (
    <RouteLoadingOverlay>
      <ProfilingRouteSkeleton />
    </RouteLoadingOverlay>
  );
}
