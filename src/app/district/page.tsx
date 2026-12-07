import { requireAdminScope } from "@/lib/auth/district-scope";
import { DISTRICT_DASHBOARD_LINKS } from "@/lib/dashboard/admin-links";
import { AdminPage } from "@/components/admin/admin-page";
import { loadAdminDashboard } from "@/components/dashboard/admin/dashboard-body";
import { NoDistrictsState } from "@/components/district/no-districts-state";

export const dynamic = "force-dynamic";

/**
 * The District Admin dashboard: the Division Admin dashboard (owner
 * 2026-12-08), every figure counted inside the admin's districts and every
 * card opening the district portal's own pages.
 */
export default async function DistrictDashboard({
  searchParams,
}: {
  searchParams: Promise<{ sy?: string | string[] }>;
}) {
  const { user, scope } = await requireAdminScope();
  const userName = user.fullName || user.email;

  if (scope.kind === "districts" && scope.districts.length === 0) {
    return (
      <AdminPage title="Dashboard" role={user.role} userName={userName}>
        <NoDistrictsState />
      </AdminPage>
    );
  }

  const { sy } = await searchParams;
  const { hero, body } = await loadAdminDashboard({
    firstName: user.firstName || user.fullName || "Admin",
    schoolYear: typeof sy === "string" ? sy : null,
    scope,
    links: DISTRICT_DASHBOARD_LINKS,
    subtitle:
      scope.kind === "division"
        ? "Here's how every school is doing today."
        : "Here's how the schools in your districts are doing today.",
  });

  return (
    <AdminPage
      title="Dashboard"
      role={user.role}
      userName={userName}
      hero={hero}
      contentClassName="min-w-0"
    >
      {body}
    </AdminPage>
  );
}
