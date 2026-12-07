import { TableSectionSkeleton } from "@/components/loading";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { PageSlide } from "@/components/ui/page-slide";
import { PageFrame } from "@/components/shell/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

/**
 * One learner, while it loads. Its own skeleton (not the directory's) so the
 * slide in from the right is the learner's page: the compact title with Back
 * and Edit beside it, the Profile card's field grid, then Enrollment history.
 */
export default function AdminLearnerLoading() {
  return (
    <RouteLoadingOverlay>
      <PageSlide side="child">
        <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1" aria-busy="true" aria-live="polite">
          <span className="sr-only">Loading learner</span>
          <PageFrame>
            <div aria-hidden>
              <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <Skeleton className="h-5 w-56" />
                  <Skeleton className="mt-1 h-7 w-64 max-w-full sm:h-8" />
                  <Skeleton className="mt-1 h-5 w-80 max-w-full" />
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Skeleton className="h-11 w-full sm:w-[10.3rem] lg:h-9" />
                  <Skeleton className="h-11 w-full sm:w-[8.4rem] lg:h-9" />
                </div>
              </div>
              <div className="space-y-6">
                <Surface className="rounded-lg">
                  <div className="border-b border-border/60 px-5 py-4">
                    <Skeleton className="h-6 w-32" />
                  </div>
                  <div className="grid gap-4 p-5 sm:grid-cols-2 lg:min-h-[19.375rem] lg:grid-cols-3">
                    {Array.from({ length: 15 }, (_, i) => (
                      <div key={i} className="space-y-1.5">
                        <Skeleton className="h-3.5 w-24" />
                        <Skeleton className="h-5 w-40 max-w-full" />
                      </div>
                    ))}
                  </div>
                </Surface>
                <Surface className="rounded-lg">
                  <div className="border-b border-border/60 px-5 py-4">
                    <Skeleton className="h-6 w-44" />
                  </div>
                  <TableSectionSkeleton
                    bare
                    showToolbar={false}
                    rows={1}
                    columns={5}
                  />
                </Surface>
              </div>
            </div>
          </PageFrame>
        </div>
      </PageSlide>
    </RouteLoadingOverlay>
  );
}
