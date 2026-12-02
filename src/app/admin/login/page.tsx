import { redirectIfSignedIn } from "@/lib/auth/login-bounce";
import { AdminLoginForm } from "@/components/forms/admin-login-form";
import { LoginShell } from "@/components/auth/login-shell";
import { GLASS_NOTE } from "@/components/auth/auth-card";
import { isAuthConfigured } from "@/lib/auth/better-auth";
import { AUTH_NOT_CONFIGURED_MESSAGE } from "@/lib/auth/login-gates";
import { sessionEndCode } from "@/lib/auth/session-end";
import { formatMessage } from "@/lib/errors/codes";
import { AppError } from "@/lib/errors/app-error";
import { reportError } from "@/lib/errors/report";

export const dynamic = "force-dynamic";

type AdminLoginPageProps = {
  searchParams: Promise<{ reason?: string }>;
};

export default async function AdminLoginPage({ searchParams }: AdminLoginPageProps) {
  // Still signed in (cookie cache expired, session not): go to the role home.
  await redirectIfSignedIn("/admin/login");
  const params = await searchParams;
  const endedCode = sessionEndCode(params.reason);
  const authReady = isAuthConfigured();

  if (!authReady) {
    // Recorded once per render while misconfigured — which is the only time it
    // happens, and the only way anyone learns of it before a school calls.
    reportError(
      new AppError("CONFIG_MISSING", {
        detail: AUTH_NOT_CONFIGURED_MESSAGE,
        context: { reason: "auth_env_missing" },
      }),
      { route: "/admin/login", routeType: "render" }
    );
  }

  // Same frame and Liquid Glass card as /login, and always light for the same reason.
  return (
    <LoginShell glass>
      <AdminLoginForm
        disabled={!authReady}
        notice={
          <>
            {endedCode ? (
              <div className={GLASS_NOTE}>
                {formatMessage(endedCode)}
              </div>
            ) : null}
            {!authReady ? (
              <div className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-warning-900">
                <p className="font-medium">Sign-in unavailable</p>
                {/* The env var names went to the error record, not to this page:
                    /admin/login is public, and anyone can read what is printed here. */}
                <p className="mt-1 text-warning-800/90">{formatMessage("CONFIG_MISSING")}</p>
              </div>
            ) : null}
          </>
        }
      />
    </LoginShell>
  );
}
