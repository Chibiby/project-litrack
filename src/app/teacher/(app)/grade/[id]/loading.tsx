import { ContentRouteLoading } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/**
 * Busy state for the whole `/teacher/grade/[id]` tree. The grade page itself
 * only redirects to the Learners roster, and entering the learner detail,
 * edit or import pages from outside shows this boundary first, before their
 * own `loading.tsx`. A table here flashed under each of them, so it stays
 * shape-neutral.
 */
export default function TeacherGradeLoading() {
  return (
    <RouteLoadingOverlay>
      <ContentRouteLoading />
    </RouteLoadingOverlay>
  );
}
