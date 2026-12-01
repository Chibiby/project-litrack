import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { teacherBannerSrc } from "@/lib/dashboard/banner";
import { AppShell } from "@/components/app-shell";
import { SchoolHeadSettingsShell } from "@/components/settings/school-head-settings-shell";

/**
 * The settings hero and Settings card are drawn once here, the way
 * `/admin/settings` does it, so picking another row swaps only the content
 * beside the card instead of reloading the whole page. Each page still runs
 * its own `requireUser`.
 */
export default async function SchoolHeadSettingsLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("SCHOOL_HEAD");
  // Hero art must never take the page down: any read failure (including a
  // database the gender migration has not reached yet) falls back to the
  // default banner.
  const gender = await prisma.schoolHeadProfile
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
      <SchoolHeadSettingsShell bannerSrc={teacherBannerSrc(gender)}>{children}</SchoolHeadSettingsShell>
    </AppShell>
  );
}
