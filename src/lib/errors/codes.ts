/**
 * Every error LITRACK can show a person, in one place.
 *
 * Pure and dependency-free, so the browser (the login form) and the server share
 * one list. Messages are plain strings with {placeholders}, never functions, so
 * this file can be handed to a translator as it is.
 *
 * Severity decides where an error is recorded, not how it reads:
 *   user     — an expected mistake the person can fix. Not recorded as an error
 *              (failed sign-ins still go to AuditLog).
 *   security — someone was refused: access, a rate limit, another school's row.
 *              Recorded in ErrorEvent.
 *   system   — something on our side failed. Recorded, eligible for an alert
 *              email, and the person gets a reference to quote.
 *
 * Adding a code: see docs/errors.md.
 */

export type ErrorSeverity = "user" | "security" | "system";

export type ErrorDefinition = {
  status: number;
  severity: ErrorSeverity;
  message: string;
};

export type ErrorParams = Record<string, string | number>;

export const ERRORS = {
  // ── Sign-in ──────────────────────────────────────────────────────────────
  AUTH_INCORRECT_PASSWORD: {
    status: 401,
    severity: "user",
    message: "Incorrect password. Check it and try again.",
  },
  AUTH_INCORRECT_CREDENTIALS: {
    status: 401,
    severity: "user",
    message: "Incorrect username or password.",
  },
  AUTH_TEACHER_NOT_FOUND: {
    status: 404,
    severity: "user",
    message:
      "No teacher account uses this email at the selected school. Check the email and school, or create an account.",
  },
  AUTH_NO_SCHOOL_HEAD_ACCOUNT: {
    status: 404,
    severity: "security",
    message:
      "This school doesn't have a School Head account yet. Contact your division office to set one up.",
  },
  AUTH_SCHOOL_INACTIVE: {
    status: 403,
    severity: "user",
    message: "This school's LITRACK access is turned off. Contact your division office.",
  },
  AUTH_TOO_MANY_ATTEMPTS: {
    status: 429,
    severity: "security",
    message: "Too many attempts. Try again in {wait}.",
  },
  AUTH_PROVIDER_RATE_LIMITED: {
    status: 429,
    severity: "security",
    message:
      "Too many sign-in attempts right now. Wait about five minutes and try again — your password has not changed, so there is no need to reset it.",
  },
  AUTH_SERVICE_UNREACHABLE: {
    status: 503,
    severity: "user",
    message: "Couldn't reach the sign-in service. Check your internet connection and try again.",
  },
  AUTH_PROVIDER_ERROR: {
    status: 502,
    severity: "system",
    message: "The sign-in service couldn't finish this request. Try again in a few minutes.",
  },
  AUTH_ACCOUNT_DEACTIVATED: {
    status: 403,
    severity: "user",
    message: "Your account has been deactivated. Contact your School Head.",
  },
  AUTH_REGISTRATION_DECLINED: {
    status: 403,
    severity: "user",
    message: "Your registration was declined. Contact your School Head.",
  },
  AUTH_TEACHER_PENDING: {
    status: 409,
    severity: "user",
    message: "Your request is pending School Head approval.",
  },
  AUTH_ACCOUNT_DISABLED: {
    status: 403,
    severity: "user",
    message: "This account has been turned off. Contact your division office.",
  },
  AUTH_SESSION_EXPIRED: {
    status: 401,
    severity: "user",
    message: "Your session ended. Sign in again to continue.",
  },
  AUTH_NOT_SIGNED_IN: {
    status: 401,
    severity: "user",
    message: "Sign in to continue.",
  },
  AUTH_FORBIDDEN: {
    status: 403,
    severity: "security",
    message: "You don't have access to {what}.",
  },
  AUTH_RESET_LINK_EXPIRED: {
    status: 401,
    severity: "user",
    message: "This reset link has expired or was already used. Request a new one.",
  },
  AUTH_CURRENT_PASSWORD_INCORRECT: {
    status: 401,
    severity: "user",
    message: "Your current password is incorrect.",
  },
  AUTH_PASSWORD_SAME: {
    status: 422,
    severity: "user",
    message: "Your new password must be different from your current one.",
  },
  AUTH_PASSWORD_WEAK: {
    status: 422,
    severity: "user",
    message:
      "That password is too easy to guess. Use a longer one with a mix of letters and numbers.",
  },
  AUTH_EMAIL_UNCHANGED: {
    status: 422,
    severity: "user",
    message: "The new email is the same as your current one.",
  },
  AUTH_EMAIL_IN_USE: {
    status: 409,
    severity: "user",
    message: "That email is already used by another LITRACK account.",
  },
  AUTH_ACCOUNT_EXISTS_SIGN_IN: {
    status: 409,
    severity: "user",
    message:
      "That email already has an account. Sign in instead, or use Forgot password to reset it.",
  },
  AUTH_REGISTERED_SIGN_IN: {
    status: 409,
    severity: "user",
    message: "Your account was created. Sign in with your email and password.",
  },
  AUTH_SIGNUPS_DISABLED: {
    status: 503,
    severity: "system",
    message: "New accounts can't be created right now. Contact your School Head.",
  },
  AUTH_EMAIL_REJECTED: {
    status: 422,
    severity: "user",
    message: "That email address was rejected. Check it and try again.",
  },
  AUTH_EMAIL_SEND_FAILED: {
    status: 503,
    severity: "system",
    message: "We couldn't send the email right now. Try again in a few minutes.",
  },
  AUTH_EMAIL_PARTIAL_UPDATE: {
    status: 500,
    severity: "system",
    message:
      "Your sign-in email changed but LITRACK couldn't save it. Don't try again yet — contact your administrator.",
  },
  /**
   * A LITRACK account with no sign-in identity behind it (`AuthUser`), e.g. a
   * restored teacher whose identity was deleted with the account. Thrown by
   * `@/lib/auth/identity`; callers usually re-map it to their own code.
   */
  IDENTITY_NOT_FOUND: {
    status: 409,
    severity: "system",
    message:
      "This account has no sign-in set up. Contact your division office to reset its password.",
  },

  // ── Admin accounts console ───────────────────────────────────────────────
  /**
   * Refusing to sign a Super Admin in as an account that is switched off.
   *
   * Not politeness and not a permission check — the admin is allowed to do
   * this, and the swap would appear to work. `getCurrentUser` signs out
   * inactive and removed accounts on their very next request, and by then the
   * admin's own session has already been replaced, so they land on the login
   * page holding a ticket they can no longer redeem. Refusing before the swap
   * is the only correct order, which is why the message names the fix.
   */
  ADMIN_IMPERSONATE_INACTIVE: {
    status: 409,
    severity: "user",
    message:
      "This account is switched off, so signing in as it would end your own session with no way back. Turn the account back on first, then sign in as it.",
  },
  /**
   * Page Test Lab could not find the demo account it signs in as — the demo
   * school or its test accounts have not been prepared (or were reset since).
   */
  TEST_LAB_NOT_PREPARED: {
    status: 409,
    severity: "user",
    message: "The test account isn't ready yet. Prepare test data on the Test Lab page, then try again.",
  },

  // ── School year ──────────────────────────────────────────────────────────
  /** A read or write that is keyed to the active school year, in a school that has none. */
  SCHOOL_YEAR_NOT_ACTIVE: {
    status: 409,
    severity: "user",
    message:
      "Your school has no active school year yet. Ask your School Head to set the school year first.",
  },

  // ── Sections ─────────────────────────────────────────────────────────────
  /**
   * Removing a section that still has learners placed in it. `{learners}` is
   * already counted and pluralised ("12 learners", "1 learner") so the message
   * tells the School Head how many to move first.
   */
  SECTION_HAS_LEARNERS: {
    status: 409,
    severity: "user",
    message: "Move the {learners} in {section} to another section first.",
  },

  // ── Transfers ────────────────────────────────────────────────────────────
  // {learners} is already counted and pluralised ("3 learners"); {have} is
  // "has" or "have" to agree with it; {reason} is a TRANSFER_BLOCK_REASON_LABELS
  // sentence fragment.
  TRANSFER_BLOCKED: {
    status: 409,
    severity: "user",
    message: "{learners} can't move to {section}: {reason}.",
  },
  TRANSFER_REQUEST_PENDING: {
    status: 409,
    severity: "user",
    message: "{learners} already {have} a transfer request waiting for a decision.",
  },
  TRANSFER_STALE: {
    status: 409,
    severity: "user",
    message: "{learners} can no longer move as requested: {reason}. Decline the request instead.",
  },
  TRANSFER_REQUESTS_CHANGED: {
    status: 409,
    severity: "user",
    message: "Some of these were already changed or decided. Refresh to see the current list.",
  },

  /** A teacher restore after the 30-day removal window; only admins can restore now. */
  LEARNER_REMOVAL_EXPIRED: {
    status: 409,
    severity: "user",
    message:
      "This learner was removed more than 30 days ago. Ask your division or district office to restore them.",
  },

  // ── MOSY ─────────────────────────────────────────────────────────────────
  /** MOSY saves are closed by the Super Admin submission lock (the default). */
  MOSY_LOCKED: {
    status: 403,
    severity: "user",
    message: "MOSY submissions are locked right now. Your Super Admin can open them.",
  },

  // ── School year ──────────────────────────────────────────────────────────
  /** Outside the Division Admin's active duration, every school is read-only. */
  SCHOOL_YEAR_CLOSED: {
    status: 403,
    severity: "user",
    message: "There is no active school year yet. Wait for the Division Admin to set one.",
  },

  // ── Requests ─────────────────────────────────────────────────────────────
  VALIDATION_FAILED: {
    status: 422,
    severity: "user",
    message: "{message}",
  },
  NOT_FOUND: {
    status: 404,
    severity: "user",
    message: "{resource} not found. It may have been deleted or moved.",
  },
  RATE_LIMITED: {
    status: 429,
    severity: "security",
    message: "Too many requests. Try again in {wait}.",
  },

  // ── Connection ───────────────────────────────────────────────────────────
  // Produced in the browser by classifyClientFailure (./client) when a request
  // never came back as a normal result, so the server could not have said it.
  /** The browser reports no network at all. Checked before anything else. */
  NETWORK_OFFLINE: {
    status: 503,
    severity: "user",
    message:
      "No internet connection. Check your Wi-Fi or mobile data, then try again. If you were saving something, it may not have gone through.",
  },
  /** The network looks fine but the request got no answer. Usually a busy or restarting server. */
  SERVER_UNREACHABLE: {
    status: 503,
    severity: "user",
    message:
      "Couldn't reach LITRACK. Your internet seems to be working, so LITRACK may be busy. Wait a moment and try again. If you were saving something, it may not have gone through.",
  },
  /**
   * The page was loaded before a new version went out, so its code no longer
   * matches the server. Reloading is the only fix and it drops unsaved input,
   * which the message says rather than hiding.
   */
  APP_UPDATED: {
    status: 409,
    severity: "user",
    message:
      "LITRACK was just updated. Reload the page to continue — anything you haven't saved on this page will need to be entered again.",
  },
  /** A list export over the row cap (admin Learners / Teachers toolbar). */
  EXPORT_TOO_MANY_ROWS: {
    status: 413,
    severity: "user",
    message:
      "That list is too long to export in one file. Narrow it with the filters (a district, a school or a grade), then export again.",
  },
  /** The request body was over the server's size limit, so it was refused unread. */
  REQUEST_TOO_LARGE: {
    status: 413,
    severity: "user",
    message:
      "That's too much to send at once. Use a smaller file (under 5 MB) or split it into parts, then try again.",
  },

  // ── Archive ──────────────────────────────────────────────────────────────
  ARCHIVE_TEACHER_PURGE_PENDING_MIGRATION: {
    status: 409,
    severity: "user",
    message:
      "This account can't be permanently deleted yet — a pending database update hasn't been applied. The account stays safely removed in the meantime; ask your division admin or developer to apply the update, then try again.",
  },

  // ── Profile photos ───────────────────────────────────────────────────────
  /**
   * The raw file a person picked, refused before it is even decoded. Client
   * side only — the server never receives the source, just the two re-encoded
   * objects made from it.
   */
  AVATAR_SOURCE_TOO_LARGE: {
    status: 413,
    severity: "user",
    message: "That picture file is too large. Pick one smaller than 5 MB.",
  },
  /**
   * The uploaded bytes are not a plain square photo of an accepted type. One
   * message for every reason on purpose: the person's next step is the same
   * whether the file was the wrong type, not square, animated, or carried
   * camera metadata we refuse to store.
   */
  AVATAR_FILE_INVALID: {
    status: 422,
    severity: "user",
    message: "That photo couldn't be used. Pick a JPG, PNG or WebP picture and try again.",
  },
  AVATAR_FILE_TOO_LARGE: {
    status: 413,
    severity: "user",
    message: "That photo is too large to save. Crop it again or pick a smaller picture.",
  },
  /**
   * The compare-and-swap lost: the photo on the account changed between this
   * request reading it and writing it. Nothing was deleted, and trying again
   * from a fresh page works.
   */
  AVATAR_CHANGED: {
    status: 409,
    severity: "user",
    message: "Your profile photo changed somewhere else while this was uploading. Refresh the page and try again.",
  },
  AVATAR_STORAGE_FAILED: {
    status: 502,
    severity: "system",
    message: "Couldn't save the profile photo. Try again in a few minutes.",
  },

  // ── Our side ─────────────────────────────────────────────────────────────
  DB_CONFLICT: {
    status: 409,
    severity: "system",
    message:
      "This conflicts with a record that already exists. Refresh the page and check before trying again.",
  },
  DB_SCHEMA_OUT_OF_DATE: {
    status: 503,
    severity: "system",
    message:
      "Couldn't {verb}: the database is missing an update this version of LITRACK needs. Trying again won't help — ask your administrator to finish the pending update.",
  },
  DB_UNAVAILABLE: {
    status: 503,
    severity: "system",
    message: "Couldn't {verb}: the database didn't respond in time. Wait a few seconds and try again.",
  },
  /**
   * A learner import whose single transaction outlived its time budget (Prisma
   * P2028), which a large file causes. Nothing was committed. Distinct from
   * DB_UNAVAILABLE, whose "wait and try again" advice is wrong here: the same
   * file will time out again, so the fix is a smaller file. System severity
   * because the limit is ours, so the person gets a reference to quote.
   */
  IMPORT_TIMED_OUT: {
    status: 503,
    severity: "system",
    message:
      "The import took too long to save. Split the file into smaller parts (for example one grade or section at a time) and import each part.",
  },
  DB_ERROR: {
    status: 500,
    severity: "system",
    message:
      "Couldn't {verb}: the database rejected the change. Try again, and if it keeps failing, contact your administrator.",
  },
  SERVICE_UNAVAILABLE: {
    status: 503,
    severity: "system",
    message: "{service} isn't responding right now. Try again in a few minutes.",
  },
  CONFIG_MISSING: {
    status: 503,
    severity: "system",
    message: "This part of LITRACK isn't set up on the server yet. Contact your administrator.",
  },
  INTERNAL_ERROR: {
    status: 500,
    severity: "system",
    message:
      "An unexpected error stopped this from finishing. Try again, and if it keeps happening, contact your administrator.",
  },
} as const satisfies Record<string, ErrorDefinition>;

export type ErrorCode = keyof typeof ERRORS;

/** What a placeholder says when the thrower did not supply it. */
const DEFAULT_PARAMS: Readonly<Record<string, string>> = {
  verb: "finish that",
  resource: "Record",
  service: "A connected service",
  wait: "a few minutes",
  what: "this",
  message: "Check the highlighted field and try again.",
  learners: "Some learners",
  section: "that section",
  reason: "something changed",
  have: "have",
};

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === "string" && Object.hasOwn(ERRORS, value);
}

export function formatMessage(code: ErrorCode, params: ErrorParams = {}): string {
  return ERRORS[code].message.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = Object.hasOwn(params, key) ? params[key] : DEFAULT_PARAMS[key];
    return value === undefined ? "" : String(value);
  });
}

/** The reference goes last, where a person copying it will look. */
export function withReference(message: string, ref: string | undefined): string {
  return ref ? `${message} Reference: ${ref}` : message;
}

/** "1 minute" / "4 minutes" — never "0 minutes", which reads as "now". */
export function formatWait(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}
