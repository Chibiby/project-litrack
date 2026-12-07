import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { PostLoginLoadingBridge } from "@/components/post-login-loading-bridge";
import { AdminDashboardSkeleton } from "@/components/dashboard/admin/dashboard-skeleton";

/**
 * Content-slot skeleton for the district dashboard (the admin dashboard's). `/district` is where a
 * district admin lands after signing in, so it gets the same post-login cover
 * as the admin home (see `src/app/admin/loading.tsx` for the nesting order).
 */
export default function DistrictLoading() {
  return (
    <PostLoginLoadingBridge>
      <RouteLoadingOverlay>
        <div className="w-full p-4 pt-1 lg:p-6 lg:pt-1">
          <AdminDashboardSkeleton />
        </div>
      </RouteLoadingOverlay>
    </PostLoginLoadingBridge>
  );
}
