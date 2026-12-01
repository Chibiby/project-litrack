import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { SEARCH_BAR_WIDTH } from "@/components/ui/search-input";
import { TableSectionSkeleton } from "@/components/loading";

/**
 * The placeholder for the ARAL learners list: the violet tutor note, then the
 * card with its "ARAL learners (N)" line, the labelled search, and the table.
 * Server-safe, CSS only. Keep it in step with aral-teacher-table.tsx.
 */
export function AralLearnersSkeleton() {
  return (
    <div aria-hidden data-slot="aral-learners-skeleton" className="space-y-6">
      <Skeleton className="h-[3.75rem] w-full rounded-lg" />
      <Card>
        <CardContent className="p-0">
          <div className="border-b px-4 py-3">
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="space-y-1.5 border-b px-4 py-3">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className={`h-11 lg:h-9 ${SEARCH_BAR_WIDTH}`} />
          </div>
          <TableSectionSkeleton bare rows={8} columns={5} showToolbar={false} />
        </CardContent>
      </Card>
    </div>
  );
}
