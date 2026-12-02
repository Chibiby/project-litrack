import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasAuthSessionCookie } from "@/lib/auth/auth-cookies";
import { authedLoginRedirect, type AppRole } from "@/lib/auth/roles";
import { peekCurrentUser } from "@/lib/auth/session";

/**
 * A login page opened by someone whose session is still valid sends them to
 * their role home (owner 2026-12-02).
 *
 * Middleware already does this, but it reads the role only from the signed
 * cookie cache, which lasts 15 minutes. Past that the role is unknown at the
 * edge and the login page rendered for a user who was still signed in. Here
 * the session cookie is checked against the database instead, and only when
 * one is present, so a signed-out visitor costs no query.
 */
export async function redirectIfSignedIn(pathname: "/login" | "/admin/login"): Promise<void> {
  const jar = await cookies();
  if (!hasAuthSessionCookie(jar.getAll().filter((c) => c.value).map((c) => c.name))) return;
  // Null for a missing, expired, removed or deactivated session: the form renders.
  const user = await peekCurrentUser();
  const target = user ? authedLoginRedirect("GET", pathname, user.role as AppRole) : null;
  if (target) redirect(target);
}
