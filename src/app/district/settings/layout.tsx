import type { ReactNode } from "react";
import { requireAdminScope } from "@/lib/auth/district-scope";
import { AppShell } from "@/components/app-shell";
import { DistrictSettingsShell } from "@/components/district/district-settings-shell";

/**
 * The settings header and Settings card are drawn once here, the way
 * `/admin/settings` does it, so picking another row swaps only the content
 * beside the card instead of reloading the whole page.
 */
export default async function DistrictSettingsLayout({ children }: { children: ReactNode }) {
  const { user } = await requireAdminScope();
  return (
    <AppShell title="Settings" role={user.role} userName={user.fullName || user.email} hideTitle framed>
      <DistrictSettingsShell>{children}</DistrictSettingsShell>
    </AppShell>
  );
}
