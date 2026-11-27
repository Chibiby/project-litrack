import { requireUser } from "@/lib/auth/session";
import { AdminPage } from "@/components/admin/admin-page";
import { loadAdminDashboard } from "@/components/dashboard/admin/dashboard-body";
import { isDeveloperAdmin } from "@/lib/auth/admin-tier";

export const dynamic = "force-dynamic";

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ sy?: string | string[] }>;
}) {
  const user = await requireUser("SUPER_ADMIN");
  const { sy } = await searchParams;
  const { hero, body } = await loadAdminDashboard({
    firstName: user.firstName || user.fullName || "Admin",
    isDeveloperAdmin: isDeveloperAdmin(user),
    schoolYear: typeof sy === "string" ? sy : null,
  });

  return (
    <AdminPage
      title="Admin Dashboard"
      role={user.role}
      userName={user.fullName || user.email}
      hero={hero}
      contentClassName="min-w-0"
      framed={false}
    >
      {body}
    </AdminPage>
  );
}
