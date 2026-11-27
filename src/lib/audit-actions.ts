/**
 * Audit action name constants.
 *
 * Deliberately side-effect-free — no `server-only`, no Next, no Prisma, no
 * `@/lib/prisma` import — so it can be imported from both the app (via
 * `src/lib/audit.ts`, which re-exports it) and standalone CLI scripts under
 * `scripts/**` that run outside of Next's module resolution (`tsx`, not
 * webpack/turbopack) and therefore cannot resolve `server-only`.
 *
 * This is the single source of truth for audit action names. Add new actions
 * here, not in `audit.ts`.
 */

export const AUDIT_ACTIONS = {
  LOGIN_SUCCESS: "LOGIN_SUCCESS",
  LOGIN_DENIED: "LOGIN_DENIED",
  LOGOUT: "LOGOUT",
  PASSWORD_CHANGE: "PASSWORD_CHANGE",
  PASSWORD_RESET_REQUEST: "PASSWORD_RESET_REQUEST",
  EMAIL_CHANGE: "EMAIL_CHANGE",
  ADMIN_EMAIL_SEND: "ADMIN_EMAIL_SEND",

  SCHOOL_CREATE: "SCHOOL_CREATE",
  SCHOOL_UPDATE: "SCHOOL_UPDATE",
  SCHOOL_DELETE: "SCHOOL_DELETE",
  /** Super Admin brought a removed school back (it returns switched off). */
  SCHOOL_RESTORE: "SCHOOL_RESTORE",
  SCHOOL_SET_ACTIVE: "SCHOOL_SET_ACTIVE",
  SCHOOL_HEAD_CREDENTIAL_REGENERATED: "SCHOOL_HEAD_CREDENTIAL_REGENERATED",
  /**
   * Super Admin put a School Head's password back to the school's School ID so
   * they could sign in and diagnose the account. The School ID is already on
   * the School row, so this logs ids only — same rule as every other action.
   */
  SCHOOL_HEAD_PASSWORD_RESET_DEFAULT: "SCHOOL_HEAD_PASSWORD_RESET_DEFAULT",
  /**
   * Super Admin revealed a School Head's own password in the accounts console.
   *
   * This is the one action in LITRACK where an admin reads a credential a
   * person chose for themselves, so it is logged on every single reveal — not
   * deduped, not batched. The row records who looked, at whose account, and
   * when; never the password, which is the whole point of logging it.
   */
  SCHOOL_HEAD_PASSWORD_VIEWED: "SCHOOL_HEAD_PASSWORD_VIEWED",
  /**
   * Super Admin issued a teacher a new one-time credential from
   * `/admin/accounts`.
   *
   * Deliberately NOT folded into `SCHOOL_HEAD_PASSWORD_RESET_DEFAULT`: that
   * string means "the live password is once again the School ID" and is
   * replayed by the `passwordIsSchoolId` backfill. A teacher reset means the
   * opposite — a random credential nobody can read back — and one shared string
   * would leave the log unable to say which happened.
   *
   * Metadata is the school id and where it was done from. NEVER the credential
   * itself, the teacher's email, or their name: the credential is shown once in
   * the admin's browser and is never persisted anywhere.
   */
  TEACHER_PASSWORD_RESET: "TEACHER_PASSWORD_RESET",
  /**
   * Super Admin took over another account's session without touching its
   * password. Any role except SUPER_ADMIN — a School Head or a teacher, the
   * latter since the accounts console replaced the school-accounts one. Both
   * ends are logged so the audit trail can always answer "was this the account
   * holder or the admin?" for any write in between; START carries `targetRole`
   * so that question can be answered without a join.
   */
  IMPERSONATION_START: "IMPERSONATION_START",
  IMPERSONATION_END: "IMPERSONATION_END",
  SCHOOL_HEAD_PROFILE_SAVE: "SCHOOL_HEAD_PROFILE_SAVE",
  GRADE_LEVEL_CREATE: "GRADE_LEVEL_CREATE",
  /**
   * A grade deactivated because it was set up by mistake. Only ever an EMPTY
   * grade — `archiveGradeLevel` refuses while any learner remains — so this row
   * can never mark the moment a class of learners was hidden.
   */
  GRADE_LEVEL_ARCHIVE: "GRADE_LEVEL_ARCHIVE",
  /**
   * The reverse, bringing back the sections archived in the same act. Advisers
   * are NOT restored with them: archiving frees an adviser, and re-attaching
   * someone to a section they may have moved on from is not this action's call.
   */
  GRADE_LEVEL_RESTORE: "GRADE_LEVEL_RESTORE",
  SCHOOL_YEAR_CREATE: "SCHOOL_YEAR_CREATE",
  SCHOOL_YEAR_SET_ACTIVE: "SCHOOL_YEAR_SET_ACTIVE",
  /**
   * A head corrected a year's label or date range. The metadata carries both the
   * old and the new values because the row is overwritten in place: without the
   * "from" side, a report that looks wrong six months later cannot be traced
   * back to the day someone moved the range.
   */
  SCHOOL_YEAR_UPDATE: "SCHOOL_YEAR_UPDATE",
  /** Only ever an empty year — see `deleteSchoolYear`. */
  SCHOOL_YEAR_DELETE: "SCHOOL_YEAR_DELETE",
  TERM_WINDOW_OVERRIDE_SET: "TERM_WINDOW_OVERRIDE_SET",
  SECTION_CREATE: "SECTION_CREATE",
  SECTION_UPDATE: "SECTION_UPDATE",
  SECTION_DELETE: "SECTION_DELETE",
  ANNOUNCEMENT_CREATE: "ANNOUNCEMENT_CREATE",
  ANNOUNCEMENT_UPDATE: "ANNOUNCEMENT_UPDATE",
  ANNOUNCEMENT_DELETE: "ANNOUNCEMENT_DELETE",
  TEACHER_INVITE: "TEACHER_INVITE",
  TEACHER_INVITE_RESEND: "TEACHER_INVITE_RESEND",
  TEACHER_INVITE_REVOKE: "TEACHER_INVITE_REVOKE",
  TEACHER_ASSIGN_GRADE: "TEACHER_ASSIGN_GRADE",
  TEACHER_ASSIGN_SECTIONS: "TEACHER_ASSIGN_SECTIONS",
  TEACHER_SET_ADVISORY_SECTION: "TEACHER_SET_ADVISORY_SECTION",
  TEACHER_ADVISORY_SETTING_CHANGE: "TEACHER_ADVISORY_SETTING_CHANGE",
  TEACHER_INVITE_ACCEPT: "TEACHER_INVITE_ACCEPT",
  TEACHER_APPROVE: "TEACHER_APPROVE",
  TEACHER_REJECT: "TEACHER_REJECT",
  TEACHER_REJECTION_CLEARED: "TEACHER_REJECTION_CLEARED",
  TEACHER_DEACTIVATE: "TEACHER_DEACTIVATE",
  TEACHER_REACTIVATE: "TEACHER_REACTIVATE",
  TEACHER_REMOVE: "TEACHER_REMOVE",
  TEACHER_REGISTER: "TEACHER_REGISTER",
  TEACHER_PROFILE_SAVE: "TEACHER_PROFILE_SAVE",
  LEARNER_CREATE: "LEARNER_CREATE",
  LEARNER_UPDATE: "LEARNER_UPDATE",
  LEARNER_ARCHIVE: "LEARNER_ARCHIVE",
  LEARNER_RESTORE: "LEARNER_RESTORE",
  /** Soft delete — sets Learner.deletedAt. Attendance/reading history is kept. */
  LEARNER_DELETE: "LEARNER_DELETE",
  LEARNER_TRANSFER: "LEARNER_TRANSFER",
  LEARNER_TRANSFER_CROSS_SCHOOL: "LEARNER_TRANSFER_CROSS_SCHOOL",
  /** A teacher or ARAL volunteer account moved to another school (accepted transfer). */
  STAFF_SCHOOL_TRANSFER_ACCEPTED: "STAFF_SCHOOL_TRANSFER_ACCEPTED",
  LEARNER_TOGGLE_ARAL: "LEARNER_TOGGLE_ARAL",
  LEARNER_ENROLL_ARAL: "LEARNER_ENROLL_ARAL",
  LEARNER_SET_ARAL_TEACHER: "LEARNER_SET_ARAL_TEACHER",
  ARAL_PROFILE_SAVE: "ARAL_PROFILE_SAVE",
  /**
   * MOSY Report saves (one row per save). Metadata holds IDs and codes only
   * (schoolId, learnerId, schoolYearId, mosyLevel, decision, reason) — never
   * `remarks`, which is free text and can carry learner PII.
   */
  ARAL_MOSY_SAVE: "ARAL_MOSY_SAVE",
  /** MOSY decision moved the learner out of ARAL (untag committed with the row). */
  ARAL_MOSY_MOVE_OUT: "ARAL_MOSY_MOVE_OUT",
  /** MOSY decision put a moved-out learner back into ARAL. */
  ARAL_MOSY_RETAG: "ARAL_MOSY_RETAG",
  /**
   * The MOSY Report page downloaded as Excel or PDF. Recorded like
   * `TERM_GRADES_EXPORT`: the file carries learner names, reading levels and
   * decision remarks out of the system. Metadata is counts, ids and codes only:
   * no names, no search text, no remarks.
   */
  ARAL_MOSY_EXPORT: "ARAL_MOSY_EXPORT",
  ATTENDANCE_MARK: "ATTENDANCE_MARK",
  /**
   * Retired with the daily grid it served. Kept because rows already written
   * under this action stay in `AuditLog`, and the viewers render the stored
   * string — dropping the key would leave history without a name.
   */
  ATTENDANCE_BULK_MARK: "ATTENDANCE_BULK_MARK",
  /** One week of a grade's ARAL attendance saved from the weekly grid. */
  ATTENDANCE_WEEK_SAVE: "ATTENDANCE_WEEK_SAVE",
  ATTENDANCE_DAY_HOLIDAY: "ATTENDANCE_DAY_HOLIDAY",
  READING_LEVEL_RECORD: "READING_LEVEL_RECORD",
  READING_LEVEL_BULK_RECORD: "READING_LEVEL_BULK_RECORD",
  /**
   * One term of one advisory section's grade sheet saved. Metadata carries the
   * placement, the term, saved/cleared counts and learner ids — never the score
   * values, which are learner PII.
   */
  TERM_GRADES_BULK_SAVE: "TERM_GRADES_BULK_SAVE",
  /** A term grade sheet downloaded as Excel. Counts only, no scores. */
  TERM_GRADES_EXPORT: "TERM_GRADES_EXPORT",
  /**
   * One learner's Kindergarten competency checklist saved (one or more rows).
   * Metadata carries the placement, learner id, competency keys touched and
   * per-term counts — never the ratings or the remark text, which are
   * learner assessment data and free-text PII respectively.
   */
  KINDER_COMPETENCY_BULK_SAVE: "KINDER_COMPETENCY_BULK_SAVE",
  /**
   * Excel download of one learner's Kindergarten checklist, by a teacher, a
   * School Head, or a Super Admin. Recorded for the same reason
   * `TERM_GRADES_EXPORT` is: a download takes learner assessment data out of
   * the system, so who took it and for whom must be answerable. Metadata
   * carries the placement, the learner id and the caller's role — never the
   * ratings or the remark text.
   */
  KINDER_COMPETENCY_EXPORT: "KINDER_COMPETENCY_EXPORT",
  /**
   * End of Terms sheet subject list edits (School Head, or Super Admin viewing
   * a school). Ids, grade and subject names only — never scores.
   */
  TERM_SUBJECT_CREATE: "TERM_SUBJECT_CREATE",
  TERM_SUBJECT_RENAME: "TERM_SUBJECT_RENAME",
  TERM_SUBJECT_ARCHIVE: "TERM_SUBJECT_ARCHIVE",
  TERM_SUBJECT_RESTORE: "TERM_SUBJECT_RESTORE",
  TERM_SUBJECT_REORDER: "TERM_SUBJECT_REORDER",
  /**
   * Super Admin edits to the tenant-less per-`GradeLevelType` End of Terms
   * subject templates (`TermSubjectDefault`). `schoolId` is always null on
   * these rows — the table has none — and metadata carries the grade type
   * and subject names only, the same PII rule as `TERM_SUBJECT_*` above.
   * Editing a template affects ONLY grades seeded (or reset) afterwards; it
   * never rewrites a school's already-seeded `TermSubject` rows.
   */
  TERM_SUBJECT_DEFAULT_CREATE: "TERM_SUBJECT_DEFAULT_CREATE",
  TERM_SUBJECT_DEFAULT_RENAME: "TERM_SUBJECT_DEFAULT_RENAME",
  TERM_SUBJECT_DEFAULT_ARCHIVE: "TERM_SUBJECT_DEFAULT_ARCHIVE",
  TERM_SUBJECT_DEFAULT_RESTORE: "TERM_SUBJECT_DEFAULT_RESTORE",
  TERM_SUBJECT_DEFAULT_REORDER: "TERM_SUBJECT_DEFAULT_REORDER",
  /**
   * A School Head's (or Super Admin viewing a school's) school-wide "Reset to
   * default", applied to every live non-FLOATING grade at once. Metadata
   * carries per-grade counts (created/restored/archived) — never subject
   * names beyond what the sibling `TERM_SUBJECT_*` rows already logged for
   * the individual writes this produced.
   */
  TERM_SUBJECT_RESET_SCHOOL: "TERM_SUBJECT_RESET_SCHOOL",
  /**
   * A Super Admin's "reset every school" run. One `TERM_SUBJECT_RESET_SCHOOL`
   * row (with `bulk: true` in its metadata) is still written per school reset
   * — this is the single summary row for the whole run. Metadata carries
   * totals only (schools/grades/created/restored/archived/failedSchools),
   * never school names or ids.
   */
  TERM_SUBJECT_RESET_ALL_SCHOOLS: "TERM_SUBJECT_RESET_ALL_SCHOOLS",
  IMPORT_LEARNERS: "IMPORT_LEARNERS",
  EXPORT_LEARNERS_EXCEL: "EXPORT_LEARNERS_EXCEL",
  EXPORT_PRINTABLE_REPORT: "EXPORT_PRINTABLE_REPORT",
  /** A Reports Hub report generated. Row counts and filter ids only. */
  REPORT_GENERATE: "REPORT_GENERATE",
  /** A Reports Hub history row removed. The file was never stored. */
  REPORT_DELETE: "REPORT_DELETE",
  /**
   * A question answered by the model backend rather than the offline index.
   *
   * Token counts and the number of help topics quoted — never the question and
   * never the answer. Both can name a learner, and an audit log is the last
   * place learner names should accumulate. This row exists to answer "how much
   * is this costing and how often is it used", not "what did they ask".
   */
  ASSISTANT_AI_QUERY: "ASSISTANT_AI_QUERY",
  /**
   * A chat message was posted. The channel id, its kind and a mention count —
   * never the body, which is a person's own words to a colleague.
   */
  CHAT_MESSAGE_SEND: "CHAT_MESSAGE_SEND",
  /**
   * A Super Admin removed someone else's chat message (moderation). Message
   * and channel ids only — the text is blanked by the delete and never logged.
   */
  CHAT_MESSAGE_MODERATE: "CHAT_MESSAGE_MODERATE",
  /** A Super Admin opened a school's staff-room channel. Deduped like ADMIN_SCHOOL_VIEW. */
  CHAT_ADMIN_VIEW: "CHAT_ADMIN_VIEW",
  /** A support ticket raised from the assistant. Ids and category only, never the body. */
  SUPPORT_TICKET_SUBMIT: "SUPPORT_TICKET_SUBMIT",
  SUPPORT_TICKET_RESOLVE: "SUPPORT_TICKET_RESOLVE",
  SUPPORT_TICKET_DECLINE: "SUPPORT_TICKET_DECLINE",
  /**
   * Temporary write access into a closed editing window. Metadata carries the
   * scope, the target period and the expiry: the facts an auditor needs to say
   * who could write what, and when it closed again.
   */
  UNLOCK_GRANT_ISSUE: "UNLOCK_GRANT_ISSUE",
  UNLOCK_GRANT_REVOKE: "UNLOCK_GRANT_REVOKE",
  /** A save that only succeeded because an unlock grant was in force. */
  UNLOCK_GRANT_USED: "UNLOCK_GRANT_USED",
  /**
   * The same three facts for a `SchoolUnlockGrant` — one grant that reopens a
   * window for every teacher in a school at once.
   *
   * Kept as their own actions rather than folded into the three above with a
   * flag, because the question an auditor asks is different: a personal grant
   * names one person who could write, and a school grant names a school. The
   * metadata follows that split — ids, the scope, the target period, the expiry
   * and a recipient COUNT. Never a teacher's name, never an email, never
   * anything about a learner.
   */
  UNLOCK_SCHOOL_GRANT_ISSUE: "UNLOCK_SCHOOL_GRANT_ISSUE",
  UNLOCK_SCHOOL_GRANT_REVOKE: "UNLOCK_SCHOOL_GRANT_REVOKE",
  UNLOCK_SCHOOL_GRANT_USED: "UNLOCK_SCHOOL_GRANT_USED",
  ADMIN_PROFILE_UPDATE: "ADMIN_PROFILE_UPDATE",
  ADMIN_SCHOOL_VIEW: "ADMIN_SCHOOL_VIEW",
  /**
   * A Super Admin login was retired (soft-deleted, Supabase auth user removed).
   * `scripts/retire-super-admin.ts` is the only writer today, run by a human,
   * not a request — metadata carries ids only, the same rule as every other
   * action here.
   */
  SUPER_ADMIN_RETIRE: "SUPER_ADMIN_RETIRE",

  /**
   * Profile photos, `resource: "User"`.
   *
   * `USER_AVATAR_UPLOAD` and `USER_AVATAR_REMOVE` are the account holder acting
   * on their own photo; `USER_AVATAR_MODERATE_REMOVE` is somebody else removing
   * it — a School Head on a teacher in their own school, or a Super Admin on
   * anyone. They are three strings rather than one with a flag because the
   * question an auditor asks of the third is different: it names a person whose
   * photo was taken down by someone with authority over them, and that must be
   * answerable without reading the metadata.
   *
   * Metadata is object paths, the sniffed mime, byte sizes, and — on the
   * moderation row — the `basis` `decideAvatarModeration` decided on plus a
   * `crossTenant` flag. NEVER a public URL (an audit row is read back in two
   * UIs, and a URL in one is a live link to a face), never a name, never an
   * email.
   */
  USER_AVATAR_UPLOAD: "USER_AVATAR_UPLOAD",
  USER_AVATAR_REMOVE: "USER_AVATAR_REMOVE",
  USER_AVATAR_MODERATE_REMOVE: "USER_AVATAR_MODERATE_REMOVE",

  /**
   * Global Archive (`/admin/archive`) restore and permanent delete.
   *
   * Deliberately NOT reusing `LEARNER_RESTORE` (means "cleared `archivedAt`")
   * or `TEACHER_REACTIVATE` (means "set `isActive`") — these are three
   * different state changes, and if two of them shared one string the log
   * would stop being able to answer which one actually happened.
   */
  ARCHIVE_LEARNER_RESTORE: "ARCHIVE_LEARNER_RESTORE",
  ARCHIVE_LEARNER_PURGE: "ARCHIVE_LEARNER_PURGE",
  ARCHIVE_TEACHER_RESTORE: "ARCHIVE_TEACHER_RESTORE",
  ARCHIVE_TEACHER_PURGE: "ARCHIVE_TEACHER_PURGE",

  /**
   * Database console. These are the highest-consequence actions in the app —
   * a restore or a reset rewrites every tenant at once — so each one logs the
   * row counts it moved and the backup it came from. Never the data itself: a
   * snapshot is the entire learner roster, and audit metadata is read back in
   * two UIs.
   *
   * `DB_BACKUP_CREATE` covers both the scheduled job and the manual button;
   * the `trigger` field in metadata separates them.
   */
  DB_BACKUP_CREATE: "DB_BACKUP_CREATE",
  DB_BACKUP_DELETE: "DB_BACKUP_DELETE",
  DB_BACKUP_DOWNLOAD: "DB_BACKUP_DOWNLOAD",
  DB_RESTORE: "DB_RESTORE",
  DB_RESTORE_UPLOAD: "DB_RESTORE_UPLOAD",
  DB_ROLLBACK: "DB_ROLLBACK",
  DB_RESET_OPERATIONAL: "DB_RESET_OPERATIONAL",
  DB_RESET_SCHOOL_ACCOUNTS: "DB_RESET_SCHOOL_ACCOUNTS",
  DB_REMOVE_TEACHER_ACCOUNTS: "DB_REMOVE_TEACHER_ACCOUNTS",

  /**
   * The training/demo tenant. `DEMO_SESSION_START` records one admin opening
   * the demo in their own browser — visibility is per session now, so this is
   * who could see the training data and when, not a deployment-wide switch.
   * Ending a session is not audited: it only ever hides demo data, it needs no
   * admin role, and a row per click would bury the openings that matter.
   * `DEMO_RESET` is the destructive one — it hard-deletes the demo schools — so
   * it logs the ids it removed, the same rule the database console follows.
   */
  DEMO_SESSION_START: "DEMO_SESSION_START",
  DEMO_PROVISION: "DEMO_PROVISION",
  DEMO_RESET: "DEMO_RESET",
  /**
   * Page Test Lab built or refreshed its fixtures inside the demo school.
   * Metadata is ids and counts only — never the generated account passwords.
   */
  TEST_LAB_PREPARE: "TEST_LAB_PREPARE",

  /**
   * Whether submission deadlines are being enforced at all
   * (`submissions.locking`). One row per flip, and the reason it is audited at
   * all: while this is off, a save past a deadline records no grant, so this is
   * the only thing that explains why the window was open.
   */
  SUBMISSION_LOCKING_SET: "SUBMISSION_LOCKING_SET",

  /**
   * The programme-wide "monthly reading level is open to everyone" switch
   * (`submissions.readingLevelUnlockAll`). Audited for the same reason as
   * `SUBMISSION_LOCKING_SET`: while it is on, a save into a closed month records
   * no grant, so this row is the only thing that explains why the window was
   * open.
   */
  READING_LEVEL_UNLOCK_ALL_SET: "READING_LEVEL_UNLOCK_ALL_SET",

  /**
   * The MOSY Report submission lock (`submissions.mosyLocked`). It defaults to
   * locked, so a flip to open is the row that explains why teachers could save.
   */
  MOSY_SUBMISSION_LOCK_SET: "MOSY_SUBMISSION_LOCK_SET",
  TEACHER_AUTO_APPROVE_WINDOW_SET: "TEACHER_AUTO_APPROVE_WINDOW_SET",
  RATE_LIMITS_PAUSE_SET: "RATE_LIMITS_PAUSE_SET",
  /** A rate limit changed, or put back to its default, on the Rate limits page. */
  RATE_LIMIT_SET: "RATE_LIMIT_SET",

  /**
   * District admin accounts (`docs/specs/district-admin.md`).
   *
   * `DISTRICT_ADMIN_CREATE` and `DISTRICT_ASSIGNMENT_ADD` are written by
   * `scripts/create-district-admins.ts`, run by a human, not a request.
   * Metadata is the username and district names — never the one-time password,
   * which exists only in the credentials CSV that script writes once.
   * `DISTRICT_ADMIN_PASSWORD_RESET` is a Super Admin issuing a new one-time
   * credential; same rule as `TEACHER_PASSWORD_RESET`: ids only, never the
   * credential.
   */
  DISTRICT_ADMIN_CREATE: "DISTRICT_ADMIN_CREATE",
  DISTRICT_ASSIGNMENT_ADD: "DISTRICT_ASSIGNMENT_ADD",
  DISTRICT_ADMIN_PASSWORD_RESET: "DISTRICT_ADMIN_PASSWORD_RESET",
  /**
   * One announcement fanned out to many schools by a district admin or the
   * division office, and its retraction. Metadata is `{ broadcastId,
   * schoolCount }` — the per-school copies are found by `broadcastId`, so the
   * row never needs to list school names.
   */
  ANNOUNCEMENT_BROADCAST: "ANNOUNCEMENT_BROADCAST",
  ANNOUNCEMENT_BROADCAST_RETRACT: "ANNOUNCEMENT_BROADCAST_RETRACT",
  /**
   * A division or district summary downloaded. Facet, level, scope kind,
   * district and school COUNTS, format and purpose — never a school, learner or
   * teacher name. Summaries hold counts only, and so does this row.
   */
  SUMMARY_EXPORT: "SUMMARY_EXPORT",
  /**
   * The School Head Monitoring > Non-compliance list downloaded (staff names
   * and task status). Metadata is the filter and row counts — never a name.
   */
  TEACHER_TASKS_EXPORT: "TEACHER_TASKS_EXPORT",
  /**
   * The admin Teachers list downloaded from its toolbar (names, schools,
   * designations). Metadata is the row count and the tab — never a name.
   */
  TEACHER_LIST_EXPORT: "TEACHER_LIST_EXPORT",
  /**
   * The admin School Heads list downloaded from its toolbar (names, schools,
   * sign-ins). Metadata is the row count — never a name.
   */
  SCHOOL_HEAD_LIST_EXPORT: "SCHOOL_HEAD_LIST_EXPORT",
  /**
   * The admin District Admins list downloaded from its toolbar (names,
   * districts, sign-ins). Metadata is the row count — never a name.
   */
  DISTRICT_ADMIN_LIST_EXPORT: "DISTRICT_ADMIN_LIST_EXPORT",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

/**
 * The only actions `AuditLog` still records.
 *
 * Project owner's decision, 2026-09-27: `AuditLog` keeps security records only.
 * On the Supabase free tier the table had become the largest thing in the
 * database, and most of it was routine work (every attendance save, every
 * learner edit, every sign-in) that the domain tables already record through
 * their own `recordedById` / `updatedAt` columns. What stays is what an
 * investigation actually needs: failed sign-ins, credential and email changes,
 * impersonation and admin viewing, account lifecycle (create, approve,
 * deactivate, remove), data leaving the system (imports, exports, downloads),
 * permanent deletes, the database console, and anything that opens a closed
 * editing window.
 *
 * `writeAudit` / `writeAuditMany` in `./audit.ts` silently drop every action
 * NOT in this list, so the ~44 call sites stay as they are and simply become
 * no-ops for non-security actions. Consequence: **adding an action to the log
 * now means adding it here too** — a new `AUDIT_ACTIONS` entry alone writes
 * nothing. `LOGIN_SUCCESS` is deliberately absent; "last signed in" lives on
 * `User.lastLoginAt` instead.
 *
 * Keys in `AUDIT_ACTIONS` that are not listed here are kept, not deleted:
 * older rows still carry those strings and the `/audit` viewers render them.
 */
export const SECURITY_AUDIT_ACTIONS = [
  // Sign-in and credentials
  AUDIT_ACTIONS.LOGIN_DENIED,
  AUDIT_ACTIONS.PASSWORD_CHANGE,
  AUDIT_ACTIONS.PASSWORD_RESET_REQUEST,
  AUDIT_ACTIONS.EMAIL_CHANGE,
  AUDIT_ACTIONS.SCHOOL_HEAD_CREDENTIAL_REGENERATED,
  AUDIT_ACTIONS.SCHOOL_HEAD_PASSWORD_RESET_DEFAULT,
  AUDIT_ACTIONS.SCHOOL_HEAD_PASSWORD_VIEWED,
  AUDIT_ACTIONS.TEACHER_PASSWORD_RESET,
  AUDIT_ACTIONS.DISTRICT_ADMIN_PASSWORD_RESET,
  // Acting as, or looking into, someone else's account or school
  AUDIT_ACTIONS.IMPERSONATION_START,
  AUDIT_ACTIONS.IMPERSONATION_END,
  AUDIT_ACTIONS.ADMIN_SCHOOL_VIEW,
  AUDIT_ACTIONS.CHAT_ADMIN_VIEW,
  AUDIT_ACTIONS.CHAT_MESSAGE_MODERATE,
  // Tenant and account lifecycle
  AUDIT_ACTIONS.SCHOOL_CREATE,
  AUDIT_ACTIONS.SCHOOL_DELETE,
  AUDIT_ACTIONS.SCHOOL_RESTORE,
  AUDIT_ACTIONS.SCHOOL_SET_ACTIVE,
  AUDIT_ACTIONS.TEACHER_APPROVE,
  AUDIT_ACTIONS.TEACHER_REJECT,
  AUDIT_ACTIONS.TEACHER_DEACTIVATE,
  AUDIT_ACTIONS.TEACHER_REACTIVATE,
  AUDIT_ACTIONS.ARCHIVE_TEACHER_RESTORE,
  AUDIT_ACTIONS.TEACHER_REMOVE,
  AUDIT_ACTIONS.TEACHER_INVITE,
  AUDIT_ACTIONS.TEACHER_INVITE_REVOKE,
  AUDIT_ACTIONS.DISTRICT_ADMIN_CREATE,
  AUDIT_ACTIONS.DISTRICT_ASSIGNMENT_ADD,
  AUDIT_ACTIONS.SUPER_ADMIN_RETIRE,
  AUDIT_ACTIONS.ADMIN_EMAIL_SEND,
  // Data entering or leaving the system
  AUDIT_ACTIONS.IMPORT_LEARNERS,
  AUDIT_ACTIONS.EXPORT_LEARNERS_EXCEL,
  AUDIT_ACTIONS.EXPORT_PRINTABLE_REPORT,
  AUDIT_ACTIONS.TERM_GRADES_EXPORT,
  AUDIT_ACTIONS.KINDER_COMPETENCY_EXPORT,
  AUDIT_ACTIONS.SUMMARY_EXPORT,
  AUDIT_ACTIONS.ARAL_MOSY_EXPORT,
  AUDIT_ACTIONS.TEACHER_TASKS_EXPORT,
  AUDIT_ACTIONS.TEACHER_LIST_EXPORT,
  AUDIT_ACTIONS.SCHOOL_HEAD_LIST_EXPORT,
  AUDIT_ACTIONS.DISTRICT_ADMIN_LIST_EXPORT,
  // Deletes and cross-tenant moves
  AUDIT_ACTIONS.LEARNER_DELETE,
  AUDIT_ACTIONS.LEARNER_TRANSFER_CROSS_SCHOOL,
  AUDIT_ACTIONS.STAFF_SCHOOL_TRANSFER_ACCEPTED,
  AUDIT_ACTIONS.ARCHIVE_LEARNER_RESTORE,
  AUDIT_ACTIONS.ARCHIVE_LEARNER_PURGE,
  AUDIT_ACTIONS.ARCHIVE_TEACHER_PURGE,
  AUDIT_ACTIONS.DEMO_RESET,
  AUDIT_ACTIONS.USER_AVATAR_MODERATE_REMOVE,
  // Database console
  AUDIT_ACTIONS.DB_BACKUP_CREATE,
  AUDIT_ACTIONS.DB_BACKUP_DELETE,
  AUDIT_ACTIONS.DB_BACKUP_DOWNLOAD,
  AUDIT_ACTIONS.DB_RESTORE,
  AUDIT_ACTIONS.DB_RESTORE_UPLOAD,
  AUDIT_ACTIONS.DB_ROLLBACK,
  AUDIT_ACTIONS.DB_RESET_OPERATIONAL,
  AUDIT_ACTIONS.DB_RESET_SCHOOL_ACCOUNTS,
  AUDIT_ACTIONS.DB_REMOVE_TEACHER_ACCOUNTS,
  // Opening closed editing windows and programme-wide switches
  AUDIT_ACTIONS.UNLOCK_GRANT_ISSUE,
  AUDIT_ACTIONS.UNLOCK_GRANT_REVOKE,
  AUDIT_ACTIONS.UNLOCK_SCHOOL_GRANT_ISSUE,
  AUDIT_ACTIONS.UNLOCK_SCHOOL_GRANT_REVOKE,
  AUDIT_ACTIONS.SUBMISSION_LOCKING_SET,
  AUDIT_ACTIONS.READING_LEVEL_UNLOCK_ALL_SET,
  AUDIT_ACTIONS.MOSY_SUBMISSION_LOCK_SET,
  AUDIT_ACTIONS.TEACHER_AUTO_APPROVE_WINDOW_SET,
  AUDIT_ACTIONS.RATE_LIMITS_PAUSE_SET,
  AUDIT_ACTIONS.RATE_LIMIT_SET,
  AUDIT_ACTIONS.TERM_WINDOW_OVERRIDE_SET,
  AUDIT_ACTIONS.TERM_SUBJECT_RESET_ALL_SCHOOLS,
] as const satisfies readonly AuditAction[];

export type SecurityAuditAction = (typeof SECURITY_AUDIT_ACTIONS)[number];

const SECURITY_AUDIT_ACTION_SET: ReadonlySet<string> = new Set(SECURITY_AUDIT_ACTIONS);

/** Whether `action` is one `AuditLog` still records. */
export function isSecurityAuditAction(action: string): action is SecurityAuditAction {
  return SECURITY_AUDIT_ACTION_SET.has(action);
}
