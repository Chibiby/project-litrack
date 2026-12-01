import { AdminDashboardSkeleton } from "@/components/dashboard/admin/dashboard-skeleton";

/**
 * The School Head dashboard uses the Super Admin dashboard's layout (owner
 * 2026-12-01), so its loading skeleton is that one too: the page lands with
 * no reflow.
 */
export function SchoolHeadDashboardSkeleton() {
  return <AdminDashboardSkeleton />;
}
