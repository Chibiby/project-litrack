import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { getSchoolName } from "@/lib/cache/school";
import { getTeacherShellContext } from "@/lib/dashboard/aggregates";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { isAralVolunteerDesignation } from "@/lib/teachers/scope";
import { ARAL_VOLUNTEER_LABEL } from "@/lib/validators/profile.schema";
import { RoleShell } from "@/components/role-shell";
import { loadHeaderSchoolYearGate } from "@/lib/school-year/header-gate";
import { PostLoginSplash } from "@/components/post-login-splash";
import { AralAssignmentAlerts } from "@/components/notifications/aral-assignment-alerts";
import { UnlockGrantAlerts } from "@/components/notifications/unlock-grant-alerts";
import { getProfilePhotoBellNotifications } from "@/lib/notifications";
import { getSchoolTransferBellNotifications } from "@/lib/transfers/notify";
import { getTeacherNavBadges } from "@/lib/nav/badges";
import { geminiConfigured } from "@/lib/assistant/gemini";
import { ImpersonationNotice } from "@/components/admin/impersonation-notice";
import { ClarityRecorder } from "@/components/clarity/clarity-recorder";
import { readImpersonation } from "@/lib/auth/impersonation-session";
import { readTestLabSession } from "@/lib/auth/test-lab";

export const dynamic = "force-dynamic";

export default async function TeacherAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser("TEACHER");

  const impersonation = await readImpersonation();
  const impersonating = impersonation?.targetUserId === user.id;
  // Proven from the session row and a live demo school, never from the browser.
  const testLab = impersonating && (await readTestLabSession(user));

  // Unlike the School Head layout, this gate is NOT bypassed while
  // impersonating. A stuck profiling wizard is one of the two things this
  // console exists to diagnose, so an admin who lands here should see the
  // actual failure the teacher sees, not a bypass around it. This is safe
  // because — unlike School Head profiling, which blocks the entire
  // /school-head tree — the teacher onboarding route is a real page that
  // renders and itself carries the banner, so there is always a way back to
  // the admin's own session.
  if (user.role === "TEACHER" && !user.profileCompleted) {
    redirect("/teacher/profiling");
  }

  const userName = user.fullName || `${user.firstName} ${user.lastName}`;

  let schoolName: string | undefined;
  let grades: { id: string; label: string; hasAral?: boolean }[] | undefined;
  let roleLabel: string | undefined;
  let isAralVolunteer = false;
  let isFloating = false;
  let hasSubjects = false;
  let advisoryPlacements: { sectionId: string; gradeLevelId: string }[] = [];

  // Layouts cannot read searchParams; super-admin school impersonation still
  // gets admin nav via role === SUPER_ADMIN. Real teachers get grade links.
  // Shell chrome must not throw on transient pool errors — that tears down
  // RoleShell for the whole /teacher tree. Degrade to a minimal sidebar.
  //
  // Keep this to the two reads the chrome itself needs. Everything awaited here
  // blocks the sidebar and header for *every* /teacher route, and the loading
  // boundary above this layout is chrome-less, so a third query bought a longer
  // blank-shell flash on every navigation in exchange for a bell badge.
  // Page-level data belongs in the page's own Suspense boundary, where it
  // streams in behind an already-painted shell.
  if (user.role === "TEACHER" && user.schoolId) {
    try {
      const [name, shell] = await Promise.all([
        getSchoolName(user.schoolId),
        getTeacherShellContext({
          schoolId: user.schoolId,
          teacherId: user.id,
          isSuperAdmin: false,
        }),
      ]);

      schoolName = name ?? undefined;
      grades = shell.grades.map((g) => ({
        id: g.id,
        label: GRADE_LEVEL_LABELS[g.type],
        hasAral: g.hasAral,
      }));
      // Passed through to the nav. Defaults to empty, so a failed read leaves
      // the nav as it would be for a teacher with no advisory.
      advisoryPlacements = shell.advisoryPlacements;
      hasSubjects = shell.hasSubjects;
      // A Non-DepEd ARAL Volunteer holds the TEACHER role but is not a teacher,
      // and the account menu is where they see themselves named. Left undefined
      // for everyone else — and if the read above failed, the default label
      // stands rather than a wrong one.
      if (isAralVolunteerDesignation(shell.designation)) {
        roleLabel = ARAL_VOLUNTEER_LABEL;
        // Same read also decides the nav: no advisory section means no advisory
        // roster, so the `Learners` row renders inert with its reason and
        // `/teacher/learners` turns them away. Defaults to false, so a failed
        // read leaves that row live rather than disabling a page for a teacher
        // who is entitled to it.
        isAralVolunteer = true;
      } else if (shell.advisoryMode === "FLOATING") {
        // A declared choice, not an unassigned state — `roleLabel` stays the
        // default "Teacher" because floating is still a real classroom role, just
        // one with no advisory section right now.
        isFloating = true;
      }
    } catch (err) {
      console.error("[teacher/layout] shell grades/school name failed:", err);
    }
  }

  return (
    <>
      <ImpersonationNotice
        userId={user.id}
        accountName={`${userName} · ${schoolName ?? "school"}`}
        impersonation={impersonation}
        schoolId={user.schoolId}
        role="TEACHER"
      />
      {/* Sibling of RoleShell (also portaled to body) so chrome cannot contain it. */}
      {!impersonating && <PostLoginSplash role="teacher" />}
      {user.role === "TEACHER" && (!impersonating || testLab) && <ClarityRecorder testLab={testLab} />}
      <RoleShell
        role={user.role}
        userId={user.id}
        userName={userName}
        avatarPath={user.avatarPath}
        schoolName={schoolName}
        grades={grades}
        roleLabel={roleLabel}
        isAralVolunteer={isAralVolunteer}
        isFloating={isFloating}
        hasSubjects={hasSubjects}
        advisoryPlacements={advisoryPlacements}
        aiEnabled={geminiConfigured()}
        schoolYearGate={loadHeaderSchoolYearGate(user)}
        trackTeacherPresence={!impersonating}
        // Streamed, not awaited; a failed count shows no badge.
        navBadges={
          user.role === "TEACHER" && user.schoolId
            ? getTeacherNavBadges(user.id, user.schoolId).catch(() => ({}))
            : undefined
        }
        // Not while an admin impersonates this teacher: `user` IS the teacher's
        // own account then, and acknowledging would stamp their row — the real
        // teacher would never be shown the release they have not read.
        lastSeenReleaseVersion={impersonating ? undefined : user.lastSeenReleaseVersion}
        // Not awaited: streamed through RoleShell/AppHeader as a promise so the
        // sidebar and header paint before the notification query resolves. Only
        // a real teacher with a school can hold one — an impersonating Super
        // Admin gets the menu's empty state instead of a query with no school.
        notifications={
          user.role === "TEACHER" && user.schoolId
            ? Promise.all([
                getProfilePhotoBellNotifications({
                  id: user.id,
                  schoolId: user.schoolId,
                  role: user.role,
                }),
                getSchoolTransferBellNotifications({
                  id: user.id,
                  schoolId: user.schoolId,
                  role: user.role,
                }).catch((err) => {
                  console.error("[layout] transfer notices failed:", err);
                  return [];
                }),
              ]).then((lists) => lists.flat())
            : []
        }
      >
        {children}
      </RoleShell>
      {/*
        Also a sibling, and also portaled — but it adds nothing to what this
        layout awaits: it fetches from the client once the shell has painted and
        the splash above has cleared the screen. Renders nothing when the
        teacher has no waiting designation, which is the usual case.
      */}
      <AralAssignmentAlerts />
      <UnlockGrantAlerts />
    </>
  );
}
