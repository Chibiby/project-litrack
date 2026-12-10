import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content-slot only — RoleShell sidebar stays mounted during soft nav. */
export default function TeacherLlcLoading() {
  return (
    <RouteLoadingOverlay>
      <TableSectionSkeleton rows={6} columns={4} />
    </RouteLoadingOverlay>
  );
}
