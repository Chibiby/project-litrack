import { Skeleton } from "@/components/ui/skeleton";
import { SEARCH_BAR_WIDTH } from "@/components/ui/search-input";

/**
 * The placeholder for `TeacherTasksBoard`, in its frame: the "Periods checked"
 * line, then the list bled to the edges of the Compliance card — toolbar
 * (search, Filters, Export), the "Export covers" line, and the rows (a table
 * from `xl`, stacked teachers below). Server-safe, CSS only. Keep it in step
 * with teacher-tasks-board.tsx.
 */
export function TeacherTasksBoardSkeleton({ tasks, rows = 8 }: { tasks: number; rows?: number }) {
  const columns = tasks + 2;
  return (
    <div aria-hidden data-slot="teacher-tasks-skeleton" className="flex flex-col gap-4">
      <Skeleton className="h-3.5 w-full max-w-2xl" />
      <div className="-mx-3 -mb-3 border-t border-border/60 sm:-mx-4 sm:-mb-4">
        <div className="flex flex-wrap items-end gap-3 border-b px-4 py-3">
          <Skeleton className={`h-11 lg:h-9 ${SEARCH_BAR_WIDTH}`} />
          <Skeleton className="h-11 w-24 lg:h-9" />
          <Skeleton className="h-11 w-36 lg:ml-auto lg:h-9" />
        </div>
        <div className="border-b px-4 py-2">
          <Skeleton className="h-3 w-64 max-w-full" />
        </div>
        <div className="hidden xl:block">
          <div className="flex gap-3 border-b border-border/60 px-3 py-3">
            {Array.from({ length: columns }, (_, i) => (
              <Skeleton key={i} className="h-3.5 min-w-[80px] flex-1" />
            ))}
          </div>
          {Array.from({ length: rows }, (_, r) => (
            <div key={r} className="flex gap-3 border-b border-border/40 px-3 py-3.5 last:border-0">
              {Array.from({ length: columns }, (_, c) => (
                <Skeleton key={c} className="h-4 min-w-[80px] flex-1" />
              ))}
            </div>
          ))}
        </div>
        <div className="divide-y divide-border/60 xl:hidden">
          {Array.from({ length: Math.min(rows, 4) }, (_, r) => (
            <div key={r} className="flex flex-col gap-3 px-3 py-3 sm:px-4">
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3.5 w-24" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: tasks }, (_, t) => (
                  <div key={t} className="space-y-1.5">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-6 w-28" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
