import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { SchoolHeadPageSkeleton } from "@/components/school-head/page-skeleton";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";

/** Content-slot skeleton: the hero, then the accounts list on its own. */
export default function AdminAccountsLoading() {
  return (
    <RouteLoadingOverlay>
      <SchoolHeadPageSkeleton hero>
        <ManagementListSkeleton figures={false} preview={false} rows={6} columns={4} />
      </SchoolHeadPageSkeleton>
    </RouteLoadingOverlay>
  );
}
