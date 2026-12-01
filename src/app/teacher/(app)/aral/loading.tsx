import { ContentRouteLoading } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/**
 * Busy state for the whole `/teacher/aral` tree. Entering any ARAL route from
 * outside ARAL shows this boundary first, before the child route's own
 * `loading.tsx`. A table here drew a table over MOSY, BOSY, attendance and
 * profiling, then morphed into their real skeletons. So it stays
 * shape-neutral, like the teacher root loading; each child route ships the
 * skeleton of its own page.
 */
export default function TeacherAralLoading() {
  return (
    <RouteLoadingOverlay>
      <ContentRouteLoading />
    </RouteLoadingOverlay>
  );
}
