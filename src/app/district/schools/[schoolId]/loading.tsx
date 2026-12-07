import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { PageFrame } from "@/components/shell/page-frame";
import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

/**
 * A panel's header band: icon tile, title, and the description in lines
 * ("1-sm": two lines on a phone, one from sm).
 */
function PanelHeaderSkeleton({ description = 0 }: { description?: 0 | 1 | "1-sm" | 2 }) {
  return (
    <div className="flex items-start gap-3 border-b border-border/60 px-4 py-4 sm:px-5">
      <Skeleton className="size-10 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <div className="flex h-6 items-center">
          <Skeleton className="h-5 w-36" />
        </div>
        {description !== 0 ? (
          <div className="mt-0.5 space-y-1.5 py-[3px]">
            <Skeleton className="h-3.5 w-72 max-w-full" />
            {description === 2 ? <Skeleton className="h-3.5 w-32" /> : null}
            {description === "1-sm" ? <Skeleton className="h-3.5 w-32 sm:hidden" /> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** One form field: its label, then the input, then (when it has one) the hint line. */
function FieldSkeleton({ hint = false }: { hint?: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex h-6 items-center">
        <Skeleton className="h-[1.0625rem] w-24" />
      </div>
      <Skeleton className="h-11 w-full lg:h-9" />
      {hint ? <Skeleton className="h-4 w-64 max-w-full" /> : null}
    </div>
  );
}

/**
 * One school in the district portal, while it loads: the framed title with
 * "All schools" beside it, the School details form, and the rail of status,
 * School Head sign-in and the school's figures (two-up on a tablet, beside the
 * form from xl).
 */
export default function DistrictSchoolLoading() {
  return (
    <RouteLoadingOverlay>
      <div className="w-full p-4 pb-24 pt-1 lg:p-6 lg:pb-24 lg:pt-1" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading school</span>
        <PageFrame>
          <div aria-hidden>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 lg:mb-6">
              <div className="min-w-0 flex-1 max-sm:basis-full">
                <Skeleton className="h-5 w-56 max-w-full" />
                <Skeleton className="mt-0.5 h-7 w-64 max-w-full sm:mt-1 sm:h-8" />
                <Skeleton className="mt-0.5 h-5 w-72 max-w-full" />
              </div>
              <Skeleton className="h-11 w-[7.6875rem] lg:h-9" />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
              <Surface className="min-w-0 rounded-lg">
                <PanelHeaderSkeleton description="1-sm" />
                <div className="space-y-4 p-4 sm:p-5">
                  <FieldSkeleton hint />
                  <FieldSkeleton />
                  <FieldSkeleton />
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      {Array.from({ length: 3 }, (_, i) => (
                        <FieldSkeleton key={i} />
                      ))}
                    </div>
                    <Skeleton className="h-4 w-64 max-w-full" />
                  </div>
                  <Skeleton className="h-11 w-[7.1875rem] lg:h-9" />
                </div>
              </Surface>

              <div className="grid min-w-0 grid-cols-1 content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
                <Surface className="min-w-0 rounded-lg">
                  <PanelHeaderSkeleton description={2} />
                  <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
                    <Skeleton className="h-[1.375rem] w-14 rounded-full" />
                    <Skeleton className="h-11 w-36 lg:h-9" />
                  </div>
                </Surface>
                <Surface className="min-w-0 rounded-lg">
                  <PanelHeaderSkeleton />
                  <div className="space-y-3 min-h-[10.5rem] p-4 sm:p-5">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-4/5" />
                    <Skeleton className="h-11 w-full lg:h-9" />
                    <Skeleton className="h-4 w-3/5" />
                  </div>
                </Surface>
                <Surface className="min-w-0 rounded-lg md:col-span-2 xl:col-span-1">
                  <PanelHeaderSkeleton />
                  <div className="grid grid-cols-1 p-2 sm:p-3 md:grid-cols-2 xl:grid-cols-1">
                    {Array.from({ length: 13 }, (_, i) => (
                      <div key={i} className="flex h-11 items-center justify-between px-3 sm:h-10">
                        <Skeleton className="h-4 w-40 max-w-[70%]" />
                        <Skeleton className="size-4" />
                      </div>
                    ))}
                  </div>
                </Surface>
              </div>
            </div>
          </div>
        </PageFrame>
      </div>
    </RouteLoadingOverlay>
  );
}
