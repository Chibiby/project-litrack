import { Skeleton } from "@/components/ui/skeleton";

/**
 * The Support hub while it loads, in the shape it opens on: the Chat / Email /
 * Support Tickets tab strip, then the chat browser — the conversation list
 * beside the empty "Select a conversation" pane. Shared by the route's
 * `loading.tsx` and the page's Suspense fallback. Server-safe.
 */
export function SupportHubSkeleton() {
  return (
    <div aria-hidden className="min-w-0 space-y-3" data-slot="support-hub-skeleton">
      <div className="flex h-[2.875rem] items-center gap-6 lg:h-[2.375rem] rounded-lg border border-border/80 bg-card px-5 shadow-card">
        <Skeleton className="h-4 w-14" />
        <Skeleton className="h-4 w-14" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="overflow-hidden rounded-xl border bg-background shadow-sm">
        <div className="grid min-h-[34rem] grid-cols-[minmax(0,1fr)] lg:grid-cols-[20.5rem_minmax(0,1fr)]">
          <div className="border-r bg-card">
            <div className="space-y-3 border-b px-3 py-3.5">
              <Skeleton className="mx-1 h-6 w-32" />
              <Skeleton className="h-11 w-full lg:h-9" />
              <div className="flex flex-wrap gap-1">
                {["w-10", "w-24", "w-24", "w-16"].map((width, i) => (
                  <Skeleton key={i} className={`h-11 rounded-full lg:h-7 ${width}`} />
                ))}
              </div>
            </div>
            <div className="h-[29rem] space-y-1 overflow-hidden p-2">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="flex h-20 items-center gap-3 rounded-lg px-2.5">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="hidden min-h-[34rem] flex-col items-center justify-center gap-3 lg:flex">
            <Skeleton className="size-12 rounded-full" />
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
      </div>
    </div>
  );
}
