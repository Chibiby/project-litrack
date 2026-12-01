import { requireAdminScope } from "@/lib/auth/district-scope";
import { PasswordForm } from "@/components/forms/password-form";

export const dynamic = "force-dynamic";

/** Password only: admin accounts sign in by username and have no mailbox to change. */
export default async function DistrictSettingsSecurityPage() {
  await requireAdminScope();

  return (
    <>
        <div className="min-w-0 max-w-xl">
          <PasswordForm mode="change" className="rounded-lg" />
        </div>
    </>
  );
}
