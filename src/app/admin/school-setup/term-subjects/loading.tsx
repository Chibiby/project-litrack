import { Skeleton } from "@/components/ui/skeleton";
import { TermSubjectDefaultsSkeleton } from "@/components/admin/term-subject-defaults-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";

/**
 * Content-slot skeleton: the banded hero, the grade picker beside the reset
 * button, then the subject card. RoleShell stays mounted.
 */
export default function AdminTermSubjectsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <div className="space-y-6">
          <div
            aria-hidden
            className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
          >
            <div className="w-full max-w-xs space-y-2">
              <Skeleton className="mt-1.5 h-4 w-20" />
              <Skeleton className="h-10 w-full" />
            </div>
            <Skeleton className="h-11 w-48 lg:h-9" />
          </div>
          <TermSubjectDefaultsSkeleton />
        </div>
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
