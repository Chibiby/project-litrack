import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { teacherBannerSrc } from "@/lib/dashboard/banner";
import { AppShell } from "@/components/app-shell";
import { TeacherSettingsShell } from "@/components/settings/teacher-settings-shell";

/**
 * The settings hero and Settings card are drawn once here, the way
 * `/admin/settings` does it, so picking another row swaps only the content
 * beside the card instead of reloading the whole page. Each page still runs
 * its own auth guard.
 */
export default async function TeacherSettingsLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("TEACHER");
  const gender = await prisma.teacherProfile
    .findUnique({ where: { userId: user.id }, select: { gender: true } })
    .then((p) => p?.gender ?? null)
    .catch(() => null);

  return (
    <AppShell
      title="Profile Settings"
      role={user.role}
      userName={user.fullName || `${user.firstName} ${user.lastName}`}
      hideTitle
      framed
    >
      <TeacherSettingsShell bannerSrc={teacherBannerSrc(gender)}>{children}</TeacherSettingsShell>
    </AppShell>
  );
}
