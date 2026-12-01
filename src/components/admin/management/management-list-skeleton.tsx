import { TableSectionSkeleton } from "@/components/loading";
import { cn } from "@/lib/utils";
import { StatGroupSkeleton } from "@/components/admin/management/summary-cards";

/**
 * A management list page while it loads (Teachers, Schools, School Heads,
 * District admins, Admin accounts): the stat group, then the list (7/10)
 * beside its preview panel (3/10). Sits straight under the hero, with no card
 * of its own, as the loaded section does. Server-safe.
 *
 * `tabs` draws the list's tab strip (All teachers, All ARAL tutors, …); the
 * other lists have none. Admin accounts is the list alone: no figures and no
 * preview panel.
 */
export function ManagementListSkeleton({
  tabs = 0,
  rows = 10,
  columns = 4,
  figures = true,
  variant = "teachers",
  preview = true,
}: {
  tabs?: number;
  rows?: number;
  columns?: number;
  figures?: boolean;
  /** Which stat group the page opens with. */
  variant?: "teachers" | "learners";
  preview?: boolean;
}) {
  return (
    <div className="min-w-0 space-y-4" data-slot="management-list-skeleton">
      {figures ? <StatGroupSkeleton variant={variant} /> : null}
      <div
        aria-hidden
        className={
          preview ? "grid gap-4 lg:grid-cols-10 lg:items-start" : undefined
        }
      >
        <div
          className={cn(
            "min-w-0 space-y-3 overflow-hidden rounded-lg border bg-card",
            preview && "lg:col-span-7",
          )}
        >
          {tabs > 0 ? (
            <div className="flex h-11 items-center gap-4 border-b px-4">
              {Array.from({ length: tabs }, (_, i) => (
                <div key={i} className="skeleton-shimmer h-4 w-24 rounded" />
              ))}
            </div>
          ) : null}
          <div className="flex min-h-11 flex-wrap items-center gap-3 px-3 sm:px-4">
            <div className="skeleton-shimmer h-4 w-28 rounded" />
            <div className="skeleton-shimmer h-11 w-full max-w-sm rounded-md lg:h-9" />
          </div>
          <TableSectionSkeleton
            bare
            rows={rows}
            columns={columns}
            showToolbar={false}
          />
          <div className="flex items-center justify-between border-t px-3 py-3 sm:px-4">
            <div className="skeleton-shimmer h-4 w-40 rounded" />
            <div className="skeleton-shimmer h-6 w-32 rounded-md" />
          </div>
        </div>
        {preview ? (
          <div className="hidden h-64 rounded-lg border bg-card lg:col-span-3 lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-2">
            <div className="skeleton-shimmer size-6 rounded-full" />
            <div className="skeleton-shimmer h-4 w-32 rounded" />
            <div className="skeleton-shimmer h-3 w-48 rounded" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
