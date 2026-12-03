import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { isSyntheticEmail } from "@/lib/auth/synthetic-email";
import { teacherBannerSrc } from "@/lib/dashboard/banner";
import { AppShell } from "@/legacy/components/app-shell";
import { PasswordForm } from "@/components/forms/password-form";
import { ChangeEmailForm } from "@/legacy/components/forms/change-email-form";
import { TeacherSettingsShell } from "@/legacy/components/settings/teacher-settings-shell";
import { readTestLabSession } from "@/lib/auth/test-lab";

export const dynamic = "force-dynamic";

export default async function TeacherSettingsSecurityPage() {
  const user = await requireUser("TEACHER");
  const [profile, dryRun] = await Promise.all([
    prisma.teacherProfile.findUnique({
      where: { userId: user.id },
      select: { gender: true },
    }),
    readTestLabSession(user),
  ]);

  return (
    <AppShell
      title="Profile Settings"
      role={user.role}
      userName={user.fullName || `${user.firstName} ${user.lastName}`}
      hideTitle
    >
      <TeacherSettingsShell active="security" bannerSrc={teacherBannerSrc(profile?.gender)}>
        <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-2">
          <PasswordForm mode="change" className="rounded-lg" dryRun={dryRun} />
          <ChangeEmailForm
            currentEmail={user.email}
            isSynthetic={isSyntheticEmail(user.email)}
            className="rounded-lg"
            dryRun={dryRun}
          />
        </div>
      </TeacherSettingsShell>
    </AppShell>
  );
}
