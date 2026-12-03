import { requireAdminScope } from "@/lib/auth/district-scope";
import { AppShell } from "@/legacy/components/app-shell";
import { PasswordForm } from "@/components/forms/password-form";
import { DistrictSettingsShell } from "@/legacy/components/district/district-settings-shell";

export const dynamic = "force-dynamic";

/** Password only: admin accounts sign in by username and have no mailbox to change. */
export default async function DistrictSettingsSecurityPage() {
  const { user } = await requireAdminScope();

  return (
    <AppShell title="Security" role={user.role} userName={user.fullName || user.email} hideTitle>
      <DistrictSettingsShell active="security">
        <div className="min-w-0 max-w-xl">
          <PasswordForm mode="change" className="rounded-lg" />
        </div>
      </DistrictSettingsShell>
    </AppShell>
  );
}
