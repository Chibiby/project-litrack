import { Skeleton } from "@/components/ui/skeleton";

/**
 * The placeholder for `TeacherTasksBoard`, in its frame: the list bled to the
 * edges of the Compliance card under the tabs — the joined toolbar (search,
 * Filter, Export) and the rows (a table from `xl`, stacked teachers below).
 * Server-safe, CSS only. Keep it in step with teacher-tasks-board.tsx.
 */
export function TeacherTasksBoardSkeleton({ tasks, rows = 8 }: { tasks: number; rows?: number }) {
  const columns = tasks + 2;
  return (
    <div aria-hidden data-slot="teacher-tasks-skeleton" className="flex flex-col">
      <div className="-m-3 sm:-m-4">
        <div className="flex border-b px-4 py-3">
          <Skeleton className="h-11 w-52 min-w-0 shrink rounded-r-none lg:h-9" />
          <Skeleton className="h-11 w-11 shrink-0 rounded-none border-l border-background sm:w-24 lg:h-9" />
          <Skeleton className="h-11 w-11 shrink-0 rounded-l-none border-l border-background sm:w-24 lg:h-9" />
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
