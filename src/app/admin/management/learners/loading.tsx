import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";
import { PageSlide } from "@/components/ui/page-slide";

/** Content-slot skeleton in the loaded page's shape: the hero, the stat group, then the learner list beside its profile panel. RoleShell stays mounted. */
export default function AdminLearnersLoading() {
  return (
    <RouteLoadingOverlay>
      <PageSlide side="parent">
        <SchoolHeadPageSkeleton hero>
          <div className="space-y-4 rounded-lg border bg-card p-3 sm:p-4">
            <StatGroupSkeleton variant="learners" />
            <div className="grid gap-4 lg:grid-cols-10 lg:items-start">
              <div className="min-w-0 space-y-3 overflow-hidden rounded-lg border lg:col-span-7">
                <div className="flex gap-4 border-b px-4 py-3">
                  {Array.from({ length: 4 }, (_, i) => (
                    <div key={i} className="skeleton-shimmer h-4 w-24 rounded" />
                  ))}
                </div>
                <TableSectionSkeleton rows={10} columns={4} showToolbar={false} className="border-0 shadow-none" />
              </div>
              <div className="hidden h-64 rounded-lg border lg:col-span-3 lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-2">
                <div className="skeleton-shimmer size-6 rounded-full" />
                <div className="skeleton-shimmer h-4 w-32 rounded" />
                <div className="skeleton-shimmer h-3 w-48 rounded" />
              </div>
            </div>
          </div>
        </SchoolHeadPageSkeleton>
      </PageSlide>
    </RouteLoadingOverlay>
  );
}
