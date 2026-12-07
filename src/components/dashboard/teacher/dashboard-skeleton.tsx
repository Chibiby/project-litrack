import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import { PageTitleSkeleton } from "@/components/loading/page-title-skeleton";
import {
  AdminChartsSkeleton,
  AdminLearnerMixSkeleton,
  ComplianceTilesSkeleton,
  EnrolledBoxSkeleton,
} from "@/components/dashboard/admin/dashboard-skeleton";

/**
 * Mirrors the teacher dashboard (`TeacherNewDashboard`) so the page does not
 * reflow when the data lands: the greeting; My learners beside the progress
 * chart, split about evenly; Learners by grade beside the follow-up list at
 * 2:1 (owner 2026-12-07); the attention rail from xl; then the two trend
 * charts. ARAL volunteers get the older stat-card layout, which this does not
 * draw: regular teachers are nearly every visit.
 */
export function TeacherDashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Loading your dashboard</span>

      <PageTitleSkeleton variant="greeting" />

      <div className="relative z-10 grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-4 lg:grid-cols-2 xl:col-start-1 xl:row-start-1" aria-hidden>
          <EnrolledBoxSkeleton />
          <ComplianceTilesSkeleton />
        </div>

        <div
          className="flex min-w-0 flex-col gap-4 xl:col-start-2 xl:row-span-2 xl:row-start-1"
          aria-hidden
        >
          <Surface as="section" className="rounded-lg p-4 sm:p-5 xl:flex-1">
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-md" />
              <Skeleton className="h-5 w-40" />
            </div>
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-7 w-full" />
              ))}
            </div>
          </Surface>
        </div>

        <div className="min-w-0 xl:col-start-1 xl:row-start-2">
          <AdminLearnerMixSkeleton columns="grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" />
        </div>
      </div>

      <AdminChartsSkeleton />
    </div>
  );
}
