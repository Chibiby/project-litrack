import { requireUser } from "@/lib/auth/session";
import { isSyntheticEmail } from "@/lib/auth/synthetic-email";
import { PasswordForm } from "@/components/forms/password-form";
import { ChangeEmailForm } from "@/components/forms/change-email-form";
import { readTestLabSession } from "@/lib/auth/test-lab";

export const dynamic = "force-dynamic";

export default async function SchoolHeadSettingsSecurityPage() {
  const user = await requireUser("SCHOOL_HEAD");
  const dryRun = await readTestLabSession(user);


  return (
    <>
        <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-2">
          <PasswordForm mode="change" className="rounded-lg" dryRun={dryRun} />
          <ChangeEmailForm
            currentEmail={user.email}
            isSynthetic={isSyntheticEmail(user.email)}
            className="rounded-lg"
            dryRun={dryRun}
          />
        </div>
    </>
  );
}
