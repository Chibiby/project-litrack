import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { SCHOOL_HEAD_ROUTES } from "@/legacy/lib/routes/school-head";
import { OnboardingShell } from "@/legacy/components/onboarding-shell";
import { PostLoginSplash } from "@/legacy/components/post-login-splash";
import { ImpersonationNotice } from "@/legacy/components/admin/impersonation-notice";
import { readTestLabSession } from "@/lib/auth/test-lab";

export const dynamic = "force-dynamic";

export default async function SchoolHeadOnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser("SCHOOL_HEAD");

  // A Test Lab session may reopen the wizard on an already-profiled demo
  // account to exercise it; every real session keeps the redirect.
  if (user.profileCompleted && !(await readTestLabSession(user))) {
    redirect(SCHOOL_HEAD_ROUTES.dashboard);
  }

  const userName = user.fullName || `${user.firstName} ${user.lastName}`;

  return (
    <>
      {/*
        The school-head app layout bypasses its profiling gate only for a bound
        impersonation session, so an admin can diagnose an unfinished profile.
        This onboarding layout still renders that session's notice and safe exit.
      */}
      <ImpersonationNotice userId={user.id} accountName={userName} />
      {/* No role prefetch — gated app routes are not available yet. */}
      <PostLoginSplash />
      <OnboardingShell>{children}</OnboardingShell>
    </>
  );
}
