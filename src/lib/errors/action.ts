import "server-only";
import { unstable_rethrow } from "next/navigation";
import { classifyError } from "./classify";
import { runInErrorScope } from "./context";
import { reportError } from "./report";
import { toFailure, type ActionFailure } from "./result";
import { openFreshReadWindow } from "@/lib/db/read-mode";

/**
 * The single handler for server actions.
 *
 * Wrap each action once and let the body throw `AppError` instead of building
 * `{ ok: false, error }` by hand. Anything else that escapes — Prisma, Supabase,
 * a bug — is classified, recorded for admins, and answered with a message that
 * is safe to show.
 *
 * `unstable_rethrow` runs FIRST and is not optional: `redirect()` and
 * `notFound()` work by throwing, `requireUser` uses both, and swallowing them
 * here would turn every sign-in redirect into a silent failure.
 */

export type ActionOptions = {
  /** Completes "Couldn't {verb}" in database messages, e.g. "save the section". */
  verb?: string;
};

export function action<Args extends unknown[], R>(
  name: string,
  fn: (...args: Args) => Promise<R>,
  options: ActionOptions = {}
): (...args: Args) => Promise<R | ActionFailure> {
  return async (...args: Args): Promise<R | ActionFailure> =>
    runInErrorScope(name, async () => {
      try {
        const result = await fn(...args);
        // Wrapped actions are the writes; read-only fetchers stay unwrapped,
        // so they never trigger the page refetch a cookie write causes.
        await openFreshReadWindow();
        return result;
      } catch (err) {
        try {
          unstable_rethrow(err);
        } catch (control) {
          // redirect() after a write (create, then go to the new page): the
          // page it lands on must read past the query cache too.
          await openFreshReadWindow();
          throw control;
        }
        const appError = classifyError(err, { verb: options.verb });
        if (appError.severity === "user") return toFailure(appError);
        const ref = reportError(appError, { route: name, routeType: "action" });
        // Only a failure on our side earns a reference: it is the code an admin
        // can look up. A refusal or a rate limit is recorded without one — the
        // person cannot act on it, and it would read as an invitation to report.
        return toFailure(appError, appError.severity === "system" ? ref : undefined);
      }
    });
}
