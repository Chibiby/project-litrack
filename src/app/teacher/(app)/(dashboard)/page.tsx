import { Suspense } from "react";
import { DashboardGlass } from "@/components/dashboard/dashboard-glass";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { teacherBannerSrc } from "@/lib/dashboard/banner";
import { isAralVolunteerDesignation } from "@/lib/teachers/scope";
import { getSchoolName } from "@/lib/cache/school";
import { AppShell } from "@/legacy/components/app-shell";
import { TeacherDashboardBody } from "@/legacy/components/dashboard/teacher/dashboard-body";
import { TeacherDashboardSkeleton } from "@/legacy/components/dashboard/teacher/dashboard-skeleton";

export const dynamic = "force-dynamic";

interface TeacherDashboardProps {
  searchParams: Promise<{ schoolId?: string }>;
}

export default async function TeacherDashboard({
  searchParams,
}: TeacherDashboardProps) {
  const params = await searchParams;
  const user = await requireUser("TEACHER");

  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const targetSchoolId =
    isSuperAdmin && params.schoolId ? params.schoolId : user.schoolId;

  if (!user.profileCompleted && !isSuperAdmin) redirect("/teacher/profiling");
  if (!targetSchoolId) redirect("/login");

  // Sidebar grades + school name for real teachers come from teacher/layout
  // (RoleShell). Only super-admin impersonation needs a page-level school name
  // for the title; AppShell ignores chrome props when already inside RoleShell.
  const schoolName = isSuperAdmin ? await getSchoolName(targetSchoolId) : null;

  // Hero art follows the teacher's own profile; Super Admin gets the default.
  // Artwork must never take the dashboard down: any read failure (including a
  // database the gender migration has not reached yet) falls back to the
  // default banner.
  // Started here, never awaited here: the body awaits it beside its own
  // overview read under Suspense, so the shell flushes first and neither read
  // waits for the other.
  // One profile read serves both the banner and the volunteer check.
  const profile = (
    isSuperAdmin
      ? Promise.resolve(null)
      : prisma.teacherProfile.findUnique({
          where: { userId: user.id },
          select: { gender: true, designation: true },
        })
  ).catch(() => null);
  const bannerSrc: Promise<string> = profile.then((p) => teacherBannerSrc(p?.gender ?? null));
  // A Non-DepEd ARAL Volunteer gets the ARAL-only dashboard. A failed read
  // falls back to the ordinary one, like the banner does.
  const isAralVolunteer: Promise<boolean> = profile.then((p) =>
    isAralVolunteerDesignation(p?.designation)
  );

  return (
    <AppShell
      // The dashboard opens with its own greeting and date, so the shell's
      // generic title block would only repeat it.
      hideTitle
      title={
        isSuperAdmin ? `Teacher View - ${schoolName || "Unknown"}` : `Hi, ${user.firstName}`
      }
      role={user.role}
      userName={user.fullName || `${user.firstName} ${user.lastName}`}
      isSuperAdminView={isSuperAdmin && !!params.schoolId}
      viewedSchoolName={schoolName ?? undefined}
    >
      <DashboardGlass>
        <Suspense fallback={<TeacherDashboardSkeleton />}>
          <TeacherDashboardBody
            bannerSrc={bannerSrc}
            isAralVolunteer={isAralVolunteer}
            schoolId={targetSchoolId}
            teacherId={user.id}
            isSuperAdmin={isSuperAdmin}
            firstName={isSuperAdmin ? "Admin" : user.firstName}
            subtitle={
              isSuperAdmin
                ? `Super Admin view of ${schoolName || "this school"} — every grade level, not one teacher's care list.`
                : undefined
            }
          />
        </Suspense>
      </DashboardGlass>
    </AppShell>
  );
}
