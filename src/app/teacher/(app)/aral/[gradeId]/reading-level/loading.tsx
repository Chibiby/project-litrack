import { AralReadingLevelRouteSkeleton } from "@/legacy/components/loading";
import { RouteLoadingOverlay } from "@/legacy/components/loading/route-loading-overlay";

/**
 * Busy state for the monthly reading level sheet.
 *
 * Content slot only: `RoleShell`'s sidebar and header stay mounted across a
 * soft nav, so this draws the gutter, the title block, and the sheet — the
 * same three things the page paints first — and nothing else.
 */
export default function TeacherAralReadingLevelLoading() {
  return (
    <RouteLoadingOverlay>
      <AralReadingLevelRouteSkeleton />
    </RouteLoadingOverlay>
  );
}
