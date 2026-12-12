/**
 * The order every snapshot writes rows in, and the reverse of the order it
 * deletes them in.
 *
 * This list is the single thing restore correctness rests on. Prisma's foreign
 * keys are not DEFERRABLE, so a restore cannot simply insert everything and let
 * the database sort it out inside a transaction — each table must land after
 * every table it points at. Getting one pair backwards produces a foreign-key
 * violation mid-restore, which is loud and recoverable; getting a *deletion*
 * pair backwards is the dangerous direction, which is why deletes walk this
 * list backwards rather than using a second hand-written list that could drift.
 *
 * A test asserts this list covers every model Prisma knows about, so adding a
 * model to `schema.prisma` without placing it here fails the suite rather than
 * silently dropping that table from every backup taken afterwards.
 *
 * Two structural facts that are easy to get wrong and are load-bearing here:
 *
 *  - `School.createdById` and `AuditLog.userId` / `AuditLog.schoolId` look like
 *    foreign keys but are plain nullable columns with no `@relation`. They
 *    impose no ordering, which is the only reason `School` can be first and
 *    `AuditLog` can be last.
 *  - `User.advisorySectionId` USED to be a real foreign key to `Section`, which
 *    forced `User` after `Section`. Wave A of multi-advisory inverted the
 *    pointer — `Section.adviserId` now points at `User` — and dropped the old
 *    key in the same migration, because keeping both would make the two models
 *    a cycle that no single order can satisfy. `User` therefore comes FIRST
 *    now, and `advisorySectionId` is a plain column imposing no ordering, the
 *    same shape as the two above.
 */

/**
 * A Prisma `where` that narrows one operational model to a single school.
 *
 * Every operational model carries one, because "clear this school's data"
 * cannot lean on `ON DELETE CASCADE`: the cascade fires from a parent row the
 * same operation is deleting, so the per-table counts would come back wrong and
 * the result would depend on delete order rather than on the filter. Models
 * with their own `schoolId` column filter on it; the rest walk the relation
 * that owns them, which is why several of these are nested.
 */
export type SchoolScope = (schoolId: string) => Record<string, unknown>;

const bySchoolId: SchoolScope = (schoolId) => ({ schoolId });
const byLearner: SchoolScope = (schoolId) => ({ learner: { schoolId } });
const byChannel: SchoolScope = (schoolId) => ({ channel: { schoolId } });

/** Prisma model name → the client delegate key (camelCase). */
export type SnapshotModel = {
  /** Prisma model name as it appears in `schema.prisma` and the DMMF. */
  model: string;
  /** Key on the Prisma client, e.g. `prisma.schoolYear`. */
  delegate: string;
  /**
   * True when the table holds records of what happened rather than the
   * structure schools are made of. "Clear operational data" empties exactly
   * these and leaves the rest, so a school keeps its years, grades, sections
   * and people while losing its learners and their records.
   */
  /**
   * False when this table is deliberately left out of snapshots and restores
   * while staying in scope for "clear operational data". Defaults to true.
   *
   * The only member today is `AuditLog`, and the reason is size: 52 MB of a
   * 111 MB database. Carrying it made a snapshot too large to build inside a
   * Cloudflare Worker at all (error 1102, memory exhausted), and a backup that
   * cannot be taken is worth less than one missing its audit trail.
   *
   * Leaving it out of `DELETE_ORDER` too means a restore no longer erases
   * audit history, which is the better behaviour independently: the trail that
   * records why someone restored should survive the restore.
   */
  inSnapshot?: boolean;
  operational: boolean;
  /**
   * How to narrow this table to one school. Required on every operational
   * model — a school-scoped clear refuses rather than guessing — and absent on
   * the structural ones, which a clear never touches.
   */
  schoolScope?: SchoolScope;
};

export const SNAPSHOT_MODELS: SnapshotModel[] = [
  // Structure: the tenant and the shape of a school year.
  { model: "School", delegate: "school", operational: false },
  // Global operator switches. No foreign key in either direction, so its
  // position is unconstrained — it sits here only because `School` first and
  // `AuditLog` last are asserted by the ordering test, and the switches are
  // conceptually part of the system's structure. Non-operational: "clear
  // operational data" must not quietly reset demo mode to its default.
  { model: "SystemSetting", delegate: "systemSetting", operational: false },
  // Super Admin's tenant-less template of default End-of-Terms subjects, one
  // set per GradeLevelType. Same shape as SystemSetting just above: no
  // schoolId, no relation into the tenant graph, so its position here is
  // unconstrained by any foreign key. Non-operational: it is the system's
  // template, not a school's data, so "clear operational data" must not
  // touch it, and it belongs in every snapshot precisely because it is
  // structural rather than because any school produced it.
  { model: "TermSubjectDefault", delegate: "termSubjectDefault", operational: false },
  // Division Admin's active duration per school-year label. No foreign keys;
  // structural, like SystemSetting: clearing operational data keeps it.
  { model: "DivisionSchoolYear", delegate: "divisionSchoolYear", operational: false },
  // The Super Admin dashboard's daily division figures. No foreign keys and
  // no school: a history of counts, so clearing operational data keeps it.
  { model: "DivisionDailySnapshot", delegate: "divisionDailySnapshot", operational: false },
  { model: "SchoolYear", delegate: "schoolYear", operational: false },
  { model: "GradeLevel", delegate: "gradeLevel", operational: false },
  // After GradeLevel (composite FK) and before TermGrade (which points at it).
  // Structural: a school's subject list is the shape of its sheets, so "clear
  // operational data" leaves it standing, like grades and sections.
  { model: "TermSubject", delegate: "termSubject", operational: false },
  // Before Section — `Section.adviserId` points at User since Wave A of the
  // multi-advisory change, and the old `User.advisorySectionId` foreign key was
  // dropped in that same migration precisely so this pair has one valid order
  // again. See the note above.
  { model: "User", delegate: "user", operational: false },
  // Better Auth identity tables. Out of snapshots (credentials never land in a
  // backup, a restore never deletes identities) and non-operational ("clear
  // operational data" never touches them). No FK from User, so position is free;
  // within themselves sessions and accounts point at AuthUser.
  { model: "AuthUser", delegate: "authUser", operational: false, inSnapshot: false },
  { model: "AuthSession", delegate: "authSession", operational: false, inSnapshot: false },
  { model: "AuthAccount", delegate: "authAccount", operational: false, inSnapshot: false },
  { model: "AuthVerification", delegate: "authVerification", operational: false, inSnapshot: false },
  // Right after User, which it points at with a Cascade FK. Structural, not
  // operational: it is who supervises which district, not a record of what a
  // learner did, so "clear operational data" must leave it standing, like the
  // rest of this structural block.
  { model: "DistrictAdminAssignment", delegate: "districtAdminAssignment", operational: false },
  { model: "Section", delegate: "section", operational: false },
  { model: "SchoolHeadProfile", delegate: "schoolHeadProfile", operational: false },
  { model: "TeacherProfile", delegate: "teacherProfile", operational: false },
  { model: "TeacherSection", delegate: "teacherSection", operational: false },
  { model: "TeacherInvite", delegate: "teacherInvite", operational: false },
  // Last of the structural block because it points at three things above it:
  // School, SchoolYear and — through `setById` — User.
  //
  // Structural, not operational, and the distinction matters here. A term
  // window is the shape of a school year, not a record of what a learner did,
  // so "clear operational data" must leave it standing: a school that had its
  // learners cleared still has the deadlines its head set, exactly as it still
  // has its grades and sections. Wiping them would silently return that school
  // to derived thirds, which is a different set of dates.
  { model: "TermWindowOverride", delegate: "termWindowOverride", operational: false },

  // After TermSubject and User. Structural, like advisers: who teaches what.
  { model: "SubjectAssignment", delegate: "subjectAssignment", operational: false },

  // Operational: learners and everything recorded about them.
  { model: "Learner", delegate: "learner", operational: true, schoolScope: bySchoolId },
  { model: "Enrollment", delegate: "enrollment", operational: true, schoolScope: bySchoolId },
  { model: "AralProfile", delegate: "aralProfile", operational: true, schoolScope: byLearner },
  { model: "Attendance", delegate: "attendance", operational: true, schoolScope: byLearner },
  {
    model: "AttendanceDayMeta",
    delegate: "attendanceDayMeta",
    operational: true,
    schoolScope: (schoolId) => ({ gradeLevel: { schoolId } }),
  },
  { model: "ReadingLevelRecord", delegate: "readingLevelRecord", operational: true, schoolScope: byLearner },
  { model: "TermGrade", delegate: "termGrade", operational: true, schoolScope: byLearner },
  // Kindergarten's checklist-style End-of-Term record, TermGrade's nearest
  // analogue: no schoolId column, tenancy goes through the same learnerId
  // relation, so it takes the same scope and sits right beside it.
  {
    model: "KinderCompetencyRecord",
    delegate: "kinderCompetencyRecord",
    operational: true,
    schoolScope: byLearner,
  },
  // After SchoolYear, TermSubject, Section and User, which it points at.
  { model: "LlcReport", delegate: "llcReport", operational: true, schoolScope: bySchoolId },
  // After SchoolYear, TermSubject and User, which it points at.
  { model: "LlcFeedback", delegate: "llcFeedback", operational: true, schoolScope: bySchoolId },
  // After School, SchoolYear, User and Learner, which it points at.
  { model: "AralMosyDecision", delegate: "aralMosyDecision", operational: true, schoolScope: bySchoolId },
  // After School, Learner, User and Section, which it points at.
  {
    model: "SectionTransferRequest",
    delegate: "sectionTransferRequest",
    operational: true,
    schoolScope: bySchoolId,
  },
  // After School, Learner and User, which it points at. `schoolId` is the
  // sending school, so a one-school restore takes the rows it sent.
  {
    model: "SchoolTransferRequest",
    delegate: "schoolTransferRequest",
    operational: true,
    schoolScope: bySchoolId,
  },
  { model: "Announcement", delegate: "announcement", operational: true, schoolScope: bySchoolId },
  { model: "Report", delegate: "report", operational: true, schoolScope: bySchoolId },
  { model: "SupportTicket", delegate: "supportTicket", operational: true, schoolScope: bySchoolId },
  // After SupportTicket — UnlockGrant.ticketId and Notification.ticketId both
  // point at it.
  { model: "UnlockGrant", delegate: "unlockGrant", operational: true, schoolScope: bySchoolId },
  // Adjacent to UnlockGrant, same shape: school-wide unlocks, scoped the same way.
  { model: "SchoolUnlockGrant", delegate: "schoolUnlockGrant", operational: true, schoolScope: bySchoolId },
  // The chat tables come before Notification, which points at ChatChannel, and
  // after User and School, which they point at. Within themselves the order is
  // the obvious one: a channel holds messages, a message holds mentions.
  { model: "ChatChannel", delegate: "chatChannel", operational: true, schoolScope: bySchoolId },
  { model: "ChatMessage", delegate: "chatMessage", operational: true, schoolScope: byChannel },
  {
    model: "ChatMention",
    delegate: "chatMention",
    operational: true,
    schoolScope: (schoolId) => ({ message: { channel: { schoolId } } }),
  },
  {
    model: "ChatReaction",
    delegate: "chatReaction",
    operational: true,
    schoolScope: (schoolId) => ({ message: { channel: { schoolId } } }),
  },
  { model: "ChatRead", delegate: "chatRead", operational: true, schoolScope: byChannel },
  { model: "Notification", delegate: "notification", operational: true, schoolScope: bySchoolId },
  // `AuditLog.schoolId` is a plain nullable column, not a relation (see the
  // note at the top). A school-scoped clear takes that school's trail and
  // leaves the system-wide rows, whose `schoolId` is null, standing.
  // Same shape as AuditLog below: a plain nullable `schoolId` column rather
  // than a relation, and no foreign keys in either direction, so its position
  // is unconstrained — it sits here only to keep AuditLog last, which is an
  // invariant the ordering test states outright.
  //
  // Included rather than skipped because a table silently missing from a
  // restore is exactly the failure this list exists to prevent, and a
  // post-incident trail is worth keeping across one. Retention already bounds
  // it to ERROR_EVENT_RETENTION_DAYS, so it cannot grow a backup without limit.
  // After School, which both point at. Derived monitoring data written by the
  // compliance-record cron: operational, so clearing a school starts its
  // compliance history over, which matches a school with no data again.
  { model: "SchoolComplianceState", delegate: "schoolComplianceState", operational: true, schoolScope: bySchoolId },
  { model: "SchoolComplianceEvent", delegate: "schoolComplianceEvent", operational: true, schoolScope: bySchoolId },
  // After School. The School Head dashboard's daily figures for its growth
  // chips: operational, so clearing a school starts its trend over.
  { model: "SchoolDailySnapshot", delegate: "schoolDailySnapshot", operational: true, schoolScope: bySchoolId },
  { model: "TeacherDailySnapshot", delegate: "teacherDailySnapshot", operational: true, schoolScope: bySchoolId },
  { model: "ErrorEvent", delegate: "errorEvent", operational: true, schoolScope: bySchoolId },
  // Out of snapshots and restores -- see `inSnapshot` above. Still operational,
  // so "clear operational data" empties it as before.
  {
    model: "AuditLog",
    delegate: "auditLog",
    operational: true,
    inSnapshot: false,
    schoolScope: bySchoolId,
  },
];

/**
 * Prisma's implicit many-to-many join table for `GradeLevel.teachers` /
 * `User.taughtGrades`. It has no model and no delegate, so `findMany` cannot
 * reach it — a snapshot built only from `SNAPSHOT_MODELS` would restore every
 * teacher and every grade level and quietly lose which teacher teaches which
 * grade. It is read and written with raw SQL instead.
 *
 * `A` is the GradeLevel id and `B` is the User id: Prisma orders the two sides
 * alphabetically by model name, and `GradeLevel` sorts before `User`.
 */
export const TEACHER_GRADES_JOIN = {
  table: "_TeacherGrades",
  /** GradeLevel.id */
  a: "A",
  /** User.id */
  b: "B",
} as const;

/**
 * Tables that exist in the database but not in `schema.prisma`, deliberately
 * left out of every snapshot, reset and restore.
 *
 * They are a Google-Sheets sync subsystem created out of band: no model, no
 * migration, and nothing in `src/` reads them. Two reasons they stay excluded
 * rather than getting swept in:
 *
 *  - `MasterSyncConfig.masterApiKey` is a plaintext key column, and backups are
 *    downloadable. A backup file must not carry a live credential out of the
 *    system.
 *  - Nothing in the app writes them, so wiping them on a reset would destroy
 *    data this app cannot recreate, to no benefit.
 *
 * If that subsystem is ever adopted properly it should get a real model, at
 * which point it joins `SNAPSHOT_MODELS` and this note goes away.
 */
export const EXCLUDED_TABLES = [
  "MasterSyncConfig",
  "SchoolSyncLink",
  "SyncInbox",
  "SyncOutbox",
] as const;

/**
 * Columns written into a snapshot as null, whatever the live row holds.
 *
 * Same rule as `EXCLUDED_TABLES` — a downloadable backup must not carry a
 * credential out of the system — applied to a column rather than a table:
 *
 *  - `User.passwordVaultCipher` is a School Head's own password, sealed. The
 *    key is not in the backup, but "encrypted" is not a reason to ship
 *    password material in a file people download and email around.
 *  - It is also wrong after a restore. Restore never touches Supabase Auth, so
 *    a restored seal describes whatever password the head had when the backup
 *    was taken, and the console would reveal a credential that no longer signs
 *    in. Null reads as "not on record — reset", which is always true.
 *
 * `passwordVaultSetAt` goes with it; a date for a password that is not there
 * would only mislead.
 */
export const REDACTED_SNAPSHOT_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  User: ["passwordVaultCipher", "passwordVaultSetAt"],
};

/** A table's rows with `REDACTED_SNAPSHOT_COLUMNS` nulled. Never mutates. */
export function redactSnapshotRows(
  model: string,
  rows: Record<string, unknown>[]
): Record<string, unknown>[] {
  const columns = REDACTED_SNAPSHOT_COLUMNS[model];
  if (!columns?.length) return rows;
  return rows.map((row) => {
    const copy = { ...row };
    for (const column of columns) {
      if (column in copy) copy[column] = null;
    }
    return copy;
  });
}

/**
 * The models a snapshot carries: every model except those marked
 * `inSnapshot: false`.
 */
export const SNAPSHOT_SCOPE = SNAPSHOT_MODELS.filter((m) => m.inSnapshot !== false);

/** Insert order. */
export const WRITE_ORDER = SNAPSHOT_SCOPE;

/** Delete order — strictly the reverse, never a second hand-maintained list. */
export const DELETE_ORDER = [...SNAPSHOT_SCOPE].reverse();

/**
 * The tables "Clear operational data" empties, in delete order.
 *
 * Built from every model rather than from `SNAPSHOT_SCOPE`: a table can be out
 * of scope for backups and still be something a reset must empty. `AuditLog`
 * is exactly that.
 */
export const OPERATIONAL_DELETE_ORDER = [...SNAPSHOT_MODELS]
  .reverse()
  .filter((m) => m.operational);
