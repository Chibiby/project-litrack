import { TitledCardStackSkeleton } from "@/components/loading/titled-card-stack-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content slot only; RoleShell stays mounted like every other admin route. */
export default function AdminDatabaseLoading() {
  return (
    <RouteLoadingOverlay>
      <TitledCardStackSkeleton
        label="Loading Database"
        tightTitle
        // The backups note, storage status, Undo, teacher approval, contents.
        cards={["h-[11.1875rem]", "h-[8.625rem]", "h-[6.375rem]", "h-[17.875rem]", "h-[28.8125rem]"]}
      />
    </RouteLoadingOverlay>
  );
}
