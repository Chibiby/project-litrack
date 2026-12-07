import { cache } from "react";
import {
  FRESH_READ_COOKIE,
  FRESH_READ_WINDOW_SECONDS,
  SERVER_ACTION_HEADER,
  shouldReadFresh,
} from "@/lib/db/read-consistency";
import { authCookiesSecure } from "@/lib/auth/auth-cookies";

/**
 * Per-request read mode, as `prisma` consults it on every property access.
 *
 * Mutable because the decision needs `await headers()` / `await cookies()`
 * while the Prisma proxy is synchronous: `primeReadMode` resolves it once,
 * early, and later reads in the same request see the result. A read made
 * before priming uses the cached binding, which is today's behaviour.
 *
 * `cache()` scopes the object to one React server request. Outside one (a
 * script, a unit test) there is no memoization, so every call gets a new
 * `{ fresh: false }` and reads stay on the cached binding.
 */
export const currentReadMode = cache((): { fresh: boolean } => ({ fresh: false }));

/**
 * Decide this request's read mode. Called at the top of `getCurrentUser`,
 * which every authenticated page, layout, and action reaches before its own
 * queries. Never throws: outside a request scope it leaves the default.
 */
export async function primeReadMode(): Promise<void> {
  if (process.env.LITRACK_DEPLOY_TARGET !== "cloudflare") return;
  const mode = currentReadMode();
  if (mode.fresh) return;
  try {
    const { cookies, headers } = await import("next/headers");
    const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
    mode.fresh = shouldReadFresh({
      isServerAction: Boolean(headerStore.get(SERVER_ACTION_HEADER)),
      hasFreshCookie: cookieStore.has(FRESH_READ_COOKIE),
    });
  } catch {
    // No request scope (build, script, unstable_cache revalidation).
  }
}

/**
 * Open this browser's read-your-writes window after a Server Action that
 * wrote, so the refresh that follows skips Hyperdrive's query cache. Called by
 * the `action()` wrapper only: setting a cookie makes Next refetch the whole
 * page, which a write needs anyway and a read-only action must not trigger.
 * Cloudflare only, like `primeReadMode`. Never throws.
 */
export async function openFreshReadWindow(): Promise<void> {
  if (process.env.LITRACK_DEPLOY_TARGET !== "cloudflare") return;
  try {
    const { cookies } = await import("next/headers");
    (await cookies()).set(FRESH_READ_COOKIE, "1", {
      maxAge: FRESH_READ_WINDOW_SECONDS,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: authCookiesSecure(),
    });
  } catch {
    // Not in a Server Action (no writable cookie store): nothing to open.
  }
}
