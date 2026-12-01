import { TitledCardStackSkeleton } from "@/components/loading/titled-card-stack-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";

/** Content slot only; RoleShell stays mounted like every other admin route. */
export default function AdminTestLabLoading() {
  return (
    <RouteLoadingOverlay>
      <TitledCardStackSkeleton
        label="Loading Page Test Lab"
        className="max-w-3xl"
        // What it does, Status, Start a session.
        cards={["h-[12.625rem]", "h-[14rem]", "h-[69.875rem]"]}
      />
    </RouteLoadingOverlay>
  );
}
