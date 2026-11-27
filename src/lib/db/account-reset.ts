import "server-only";
import { prisma } from "@/lib/prisma";
import { deleteIdentity, setPassword, setRole } from "@/lib/auth/identity";
import { revokeAllSessions } from "@/lib/auth/auth-session";
import { hashPassword } from "@/lib/auth/password-hash";
import { TEACHER_EMAIL_DOMAIN } from "@/lib/auth/synthetic-email";
import { defaultSchoolHeadPassword } from "@/lib/auth/school-head-password";
import { releaseTeacherAdvisory } from "@/lib/teachers/release-advisory";

/**
 * Bulk account operations for the database console.
 *
 * Both are written to be *resumable* rather than atomic across accounts: each
 * account is independent, a failure on one is recorded and the rest continue,
 * and re-running finishes the job. The alternative — abort the whole batch on
 * the first failure — leaves no way to tell how far it got.
 */

/** Bounded parallelism: a few accounts at a time beats one at a time. */
const CONCURRENCY = 5;

export type BulkResult = {
  processed: number;
  failed: { id: string; label: string; reason: string }[];
};

async function inBatches<T>(items: T[], worker: (item: T) => Promise<void>): Promise<void> {
  for (let i = 0; i < items.length; i += CONCURRENCY) {
    await Promise.all(items.slice(i, i + CONCURRENCY).map(worker));
  }
}

function reasonOf(err: unknown): string {
  return err instanceof Error ? err.message : "Unknown error";
}

/**
 * Put every school's School Head password back to that school's School ID.
 *
 * Same operation the per-row Reset performs in the accounts console,
 * applied to every school at once, and it sets `passwordIsSchoolId` for the
 * same reason: it is the only way the console can show a working credential
 * without anyone storing a plaintext password.
 *
 * `mustChangePassword` is cleared, not set — after a bulk reset every head
 * should be able to sign straight in, and the first-login prompt is optional.
 *
 * With `schoolId` given, only that school's head is reset.
 */
export async function resetAllSchoolHeadPasswords(schoolId?: string | null): Promise<BulkResult> {
  const heads = await prisma.user.findMany({
    where: {
      role: "SCHOOL_HEAD",
      deletedAt: null,
      isActive: true,
      // Never the demo school (owner decision 2026-11-27): Page Test Lab owns it.
      school: { deletedAt: null, isDemo: false },
      ...(schoolId ? { schoolId } : {}),
    },
    orderBy: [{ schoolId: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      authId: true,
      schoolId: true,
      createdAt: true,
      fullName: true,
      school: { select: { id: true, name: true, schoolIdCode: true } },
    },
  });

  const failed: BulkResult["failed"] = [];
  let processed = 0;
  const signInHeadIds = new Set<string>();
  const seenSchools = new Set<string>();
  for (const head of heads) {
    if (head.schoolId && !seenSchools.has(head.schoolId)) {
      seenSchools.add(head.schoolId);
      signInHeadIds.add(head.id);
    }
  }

  await inBatches(heads.filter((head) => signInHeadIds.has(head.id)), async (head) => {
    const label = head.school?.name ?? head.fullName ?? head.id;
    if (!head.school) {
      failed.push({ id: head.id, label, reason: "No school attached" });
      return;
    }
    try {
      const passwordHash = await hashPassword(defaultSchoolHeadPassword(head.school.schoolIdCode));

      // Identity password and User flags commit together. `isActive` is not
      // touched: a password reset must never reactivate a deactivated account.
      await prisma.$transaction(async (tx) => {
        await setPassword(head.authId, { hash: passwordHash }, tx);
        await setRole(head.authId, "SCHOOL_HEAD", tx);
        await tx.user.update({
          where: { id: head.id },
          data: {
            passwordIsSchoolId: true,
            mustChangePassword: false,
            // The sealed copy described a password that no longer signs anyone
            // in. `passwordIsSchoolId` is what the console reads now.
            passwordVaultCipher: null,
            passwordVaultSetAt: null,
          },
        });
      });
      await revokeAllSessions(head.authId);
      processed += 1;
    } catch (err) {
      failed.push({ id: head.id, label, reason: reasonOf(err) });
    }
  });

  return { processed, failed };
}

/**
 * Frees the address for re-registration while keeping the person's name on history.
 * `originalTeacherEmail` recognises this shape and shows no address for it.
 */
function tombstoneEmail(userId: string): string {
  return `removed+${userId}@${TEACHER_EMAIL_DOMAIN}`;
}

/**
 * Remove every teacher account.
 *
 * Soft delete, not `DELETE`, and deliberately so even though a hard delete
 * would now succeed. Nine tables record who did something by pointing at
 * `User` — `Attendance.recordedById`, `AttendanceDayMeta.recordedById`,
 * `ReadingLevelRecord.recordedById`, `TermGrade.recordedById`,
 * `Announcement.authorId`, `Report.createdById`, `UnlockGrant.grantedById`,
 * `SchoolUnlockGrant.grantedById`, `TermWindowOverride.setById`. Until
 * migration `20260912000001` those foreign keys restricted on delete and a
 * hard delete was impossible; they are nullable with `ON DELETE SET NULL` now,
 * so a hard delete succeeds and silently blanks the recorder on every one of
 * those rows.
 *
 * That is exactly why this stays a soft delete. This function removes a whole
 * school's teachers at once, and blanking attribution across a school's entire
 * attendance, assessment and grade history is not something a bulk reset should
 * do as a side effect. Permanently deleting one account, with its cost shown
 * first, is `/admin/archive`'s job and nothing else's.
 *
 * What removal actually means here, and it is complete from every angle a user
 * can see: the sign-in identity is deleted so the password stops working,
 * `deletedAt` is set so `getCurrentUser` signs out anyone still holding a
 * session and every list filters the row out, and the login email is
 * tombstoned so the same teacher can register again from scratch. The Prisma
 * row survives only to keep "who recorded this" answerable.
 *
 * With `schoolId` given, only that school's teachers are removed.
 */
export async function removeAllTeacherAccounts(schoolId?: string | null): Promise<BulkResult> {
  const teachers = await prisma.user.findMany({
    // Never the demo school's teachers: Page Test Lab owns them.
    where: { role: "TEACHER", deletedAt: null, NOT: { school: { isDemo: true } }, ...(schoolId ? { schoolId } : {}) },
    select: TEACHER_REMOVAL_FIELDS,
  });
  return removeTeacherRows(teachers);
}

/**
 * Remove a named set of teachers from one school.
 *
 * `schoolId` is part of the query rather than something the caller is trusted
 * to have checked. The admin school page does check it, and returns a generic
 * "Not found" when an id belongs elsewhere; this is the second lock, so a bug
 * up there cannot turn into a cross-tenant deletion down here.
 */
export async function removeTeacherAccountsByIds(
  schoolId: string,
  ids: string[]
): Promise<BulkResult> {
  if (ids.length === 0) return { processed: 0, failed: [] };

  const teachers = await prisma.user.findMany({
    where: { id: { in: ids }, schoolId, role: "TEACHER", deletedAt: null },
    select: TEACHER_REMOVAL_FIELDS,
  });
  return removeTeacherRows(teachers);
}

/** Everything `removeTeacherRows` needs, and nothing else. */
const TEACHER_REMOVAL_FIELDS = {
  id: true,
  authId: true,
  fullName: true,
  email: true,
  schoolId: true,
} as const;

type TeacherRow = {
  id: string;
  authId: string;
  fullName: string;
  email: string;
  schoolId: string | null;
};

/**
 * The removal itself, over whichever teachers the caller selected.
 *
 * Split out so "every teacher" and "these four teachers" cannot drift apart:
 * the tombstoning, the identity deletion and the advisory release all have to
 * happen together, and a second copy of this loop would eventually forget one
 * of them.
 */
async function removeTeacherRows(teachers: TeacherRow[]): Promise<BulkResult> {
  const failed: BulkResult["failed"] = [];
  let processed = 0;

  await inBatches(teachers, async (teacher) => {
    const label = teacher.fullName || teacher.email;
    try {
      // An identity already gone (manually deleted, or a previous run that
      // failed after this step) is success, so it never blocks the Prisma side
      // and leaves the account visible in the app forever.
      await deleteIdentity(teacher.authId);

      await prisma.$transaction(async (tx) => {
        // Same release the School Head's Remove performs: sections back to
        // Unassigned, learners adviser-less. Scoped to the teacher's own school —
        // the bulk path can span every school, so there is no single caller
        // school to use. A teacher attached to none advises nothing to release.
        if (teacher.schoolId) {
          await releaseTeacherAdvisory(tx, {
            teacherId: teacher.id,
            schoolId: teacher.schoolId,
          });
        }
        await tx.user.update({
          where: { id: teacher.id },
          data: {
            deletedAt: new Date(),
            isActive: false,
            email: tombstoneEmail(teacher.id),
            // `@unique` on User — a stale pointer would keep the section
            // adviser-less *and* unassignable to anyone new.
            advisorySectionId: null,
            mustChangePassword: false,
            passwordIsSchoolId: false,
            passwordVaultCipher: null,
            passwordVaultSetAt: null,
          },
        });
      });
      processed += 1;
    } catch (err) {
      failed.push({ id: teacher.id, label, reason: reasonOf(err) });
    }
  });

  return { processed, failed };
}

/** Headline numbers for the console, before anything is clicked. */
export async function accountCounts(): Promise<{ schoolHeads: number; teachers: number }> {
  const [schoolHeads, teachers] = await Promise.all([
    prisma.user.count({ where: { role: "SCHOOL_HEAD", deletedAt: null, NOT: { school: { isDemo: true } } } }),
    prisma.user.count({ where: { role: "TEACHER", deletedAt: null, NOT: { school: { isDemo: true } } } }),
  ]);
  return { schoolHeads, teachers };
}

/**
 * The same two numbers per school, so the console can relabel its buttons the
 * moment a school is picked without a round trip.
 *
 * One `groupBy` rather than a count per school: at 300-odd schools the second
 * shape is 600 queries on a page that already reads every table's row count.
 * Schools with neither a head nor a teacher still belong in the list — they are
 * exactly the ones an admin is most likely to be clearing — so the counts are
 * merged onto the school list rather than derived from it.
 */
export async function accountCountsBySchool(): Promise<
  { id: string; name: string; schoolHeads: number; teachers: number }[]
> {
  const [schools, grouped] = await Promise.all([
    prisma.school.findMany({
      where: { deletedAt: null, isDemo: false },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.user.groupBy({
      by: ["schoolId", "role"],
      where: { deletedAt: null, role: { in: ["SCHOOL_HEAD", "TEACHER"] }, schoolId: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const tally = new Map<string, { schoolHeads: number; teachers: number }>();
  for (const row of grouped) {
    if (!row.schoolId) continue;
    const entry = tally.get(row.schoolId) ?? { schoolHeads: 0, teachers: 0 };
    if (row.role === "SCHOOL_HEAD") entry.schoolHeads = row._count._all;
    else entry.teachers = row._count._all;
    tally.set(row.schoolId, entry);
  }

  return schools.map((school) => ({
    id: school.id,
    name: school.name,
    schoolHeads: tally.get(school.id)?.schoolHeads ?? 0,
    teachers: tally.get(school.id)?.teachers ?? 0,
  }));
}
