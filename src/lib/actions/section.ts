"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSchoolUser } from "@/lib/auth/session";
import {
  createSectionSchema,
  updateSectionSchema,
  sectionIdSchema,
} from "@/lib/validators/section.schema";
import { writeAudit, AUDIT_ACTIONS } from "@/lib/audit";
import {
  revalidateSchoolDashboard,
  revalidateSchoolHeadTeachers,
  revalidateSchoolsList,
  revalidateSchoolTeachers,
  revalidateTeacherCaches,
} from "@/lib/cache/revalidate";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { nextUnusedLetter } from "@/lib/section-letters";
import { action } from "@/lib/errors/action";
import { AppError, fieldError, resourceNotFound } from "@/lib/errors/app-error";
import { parseInput } from "@/lib/errors/validation";
import { createGradeLevelSchema } from "@/lib/validators/grade-level.schema";

type ActionResult = { ok: true } | { ok: false; error: string };
type DeleteSectionResult =
  | { ok: true; /** The grade had no section left and was deactivated with it. */ gradeDeactivated?: boolean }
  | { ok: false; error: string };

type SchoolHead = { id: string; schoolId: string; profileCompleted?: boolean | null };

/**
 * The grade a new section goes into, switched on first when it is off (owner
 * 2026-12-02: Grade and Section lists every grade, and a grade with no section
 * is deactivated, so adding the first section is how a grade comes back).
 *
 * Addressed by id (an existing grade, on or off) or, for a grade the school
 * never created, by type. A deactivated grade comes back the way
 * `restoreGradeLevel` brings it back: with the sections deactivated in the
 * same act, matched on the grade's own `deletedAt`.
 */
async function activeGradeFor(
  user: SchoolHead,
  formData: FormData
): Promise<{ id: string }> {
  const gradeLevelId = String(formData.get("gradeLevelId") ?? "").trim();
  const gradeType = String(formData.get("gradeType") ?? "").trim();

  let grade: { id: string; type: string; deletedAt: Date | null } | null = null;
  if (gradeLevelId) {
    grade = await prisma.gradeLevel.findFirst({
      where: { id: gradeLevelId, schoolId: user.schoolId },
      select: { id: true, type: true, deletedAt: true },
    });
  } else if (gradeType) {
    const parsed = createGradeLevelSchema.safeParse({ type: gradeType });
    if (!parsed.success) throw fieldError("gradeType", "Invalid grade level");
    grade = await prisma.gradeLevel.findFirst({
      where: { schoolId: user.schoolId, type: parsed.data.type },
      select: { id: true, type: true, deletedAt: true },
    });
    if (!grade) {
      if (user.profileCompleted === false) {
        throw fieldError("profile", "Complete your profile first");
      }
      const created = await prisma.gradeLevel.create({
        data: { schoolId: user.schoolId, type: parsed.data.type },
        select: { id: true, type: true },
      });
      await writeAudit({
        userId: user.id,
        schoolId: user.schoolId,
        action: AUDIT_ACTIONS.GRADE_LEVEL_CREATE,
        resource: "GradeLevel",
        resourceId: created.id,
        metadata: { schoolId: user.schoolId, gradeLevelId: created.id, type: created.type },
      });
      revalidateSchoolsList();
      return { id: created.id };
    }
  } else {
    throw fieldError("gradeLevelId", "Grade level required");
  }
  if (!grade) throw resourceNotFound("Grade level");
  if (!grade.deletedAt) return { id: grade.id };

  const archivedAt = grade.deletedAt;
  const restoredSections = await prisma.$transaction(async (tx) => {
    const { count } = await tx.section.updateMany({
      where: { gradeLevelId: grade.id, deletedAt: archivedAt },
      data: { deletedAt: null },
    });
    await tx.gradeLevel.update({ where: { id: grade.id }, data: { deletedAt: null } });
    return count;
  });
  await writeAudit({
    userId: user.id,
    schoolId: user.schoolId,
    action: AUDIT_ACTIONS.GRADE_LEVEL_RESTORE,
    resource: "GradeLevel",
    resourceId: grade.id,
    metadata: { schoolId: user.schoolId, gradeLevelId: grade.id, type: grade.type, restoredSections },
  });
  revalidateSchoolsList();
  return { id: grade.id };
}

const SECTION_NAME_TAKEN = "A section with this name already exists in this grade";

export const createSection = action("createSection", async (formData: FormData): Promise<ActionResult> => {
  const user = await requireSchoolUser("SCHOOL_HEAD");

  // The name is checked before any grade is switched on, so a bad name changes nothing.
  parseInput(createSectionSchema, { gradeLevelId: "pending", name: formData.get("name") });
  const target = await activeGradeFor(user, formData);
  const parsed = {
    data: parseInput(createSectionSchema, {
      gradeLevelId: target.id,
      name: formData.get("name"),
    }),
  };

  const grade = await prisma.gradeLevel.findFirst({
    where: {
      id: parsed.data.gradeLevelId,
      schoolId: user.schoolId,
      deletedAt: null,
    },
  });
  if (!grade) throw resourceNotFound("Grade level");

  // Case-insensitive: "Mabini", "MABINI" and "mabini" are one section, not three.
  // The revive path in school-head.ts already folded case; this one did not, and
  // CSV import resolves section names case-insensitively — so duplicates created
  // here silently captured whichever row the importer happened to hit first.
  const existing = await prisma.section.findFirst({
    where: {
      gradeLevelId: parsed.data.gradeLevelId,
      name: { equals: parsed.data.name, mode: "insensitive" },
    },
  });

  let section;
  if (existing?.deletedAt) {
    section = await prisma.section.update({
      where: { id: existing.id },
      data: { deletedAt: null },
    });
  } else if (existing) {
    throw fieldError("name", SECTION_NAME_TAKEN);
  } else {
    section = await prisma.section.create({
      data: {
        schoolId: user.schoolId,
        gradeLevelId: parsed.data.gradeLevelId,
        name: parsed.data.name,
      },
    });
  }

  await writeAudit({
    userId: user.id,
    schoolId: user.schoolId,
    action: AUDIT_ACTIONS.SECTION_CREATE,
    resource: "Section",
    resourceId: section.id,
    metadata: {
      schoolId: user.schoolId,
      gradeLevelId: section.gradeLevelId,
      name: section.name,
    },
  });

  revalidatePath(SCHOOL_HEAD_ROUTES.schoolGradeLevels);
  revalidateSchoolDashboard(user.schoolId);
  return { ok: true };
}, { verb: "create the section" });

export const updateSection = action("updateSection", async (formData: FormData): Promise<ActionResult> => {
  const user = await requireSchoolUser("SCHOOL_HEAD");

  const parsed = {
    data: parseInput(updateSectionSchema, {
      sectionId: formData.get("sectionId"),
      name: formData.get("name"),
    }),
  };

  const section = await prisma.section.findFirst({
    where: {
      id: parsed.data.sectionId,
      schoolId: user.schoolId,
      deletedAt: null,
    },
  });
  if (!section) throw resourceNotFound("Section");

  // Rename had no uniqueness check at all, so "A" could be renamed onto an existing
  // "B" in the same grade. Same case-insensitive rule as create; the section's own
  // row is excluded so re-saving an unchanged name is not reported as a clash.
  const clash = await prisma.section.findFirst({
    where: {
      gradeLevelId: section.gradeLevelId,
      deletedAt: null,
      id: { not: section.id },
      name: { equals: parsed.data.name, mode: "insensitive" },
    },
    select: { id: true },
  });
  if (clash) throw fieldError("name", SECTION_NAME_TAKEN);

  try {
    await prisma.section.update({
      where: { id: section.id },
      data: { name: parsed.data.name },
    });
  } catch (err) {
    // A concurrent rename onto the same name slips past the read above and lands
    // on the unique index. That one known condition keeps its specific message;
    // everything else is classified by `action()`.
    const msg = err instanceof Error ? err.message : "";
    if (
      (err as { code?: unknown } | null)?.code === "P2002" ||
      msg.includes("Unique constraint") ||
      msg.includes("gradeLevelId_name")
    ) {
      throw fieldError("name", SECTION_NAME_TAKEN);
    }
    throw err;
  }

  await writeAudit({
    userId: user.id,
    schoolId: user.schoolId,
    action: AUDIT_ACTIONS.SECTION_UPDATE,
    resource: "Section",
    resourceId: section.id,
    metadata: {
      schoolId: user.schoolId,
      sectionId: section.id,
      name: parsed.data.name,
    },
  });

  revalidatePath(SCHOOL_HEAD_ROUTES.schoolGradeLevels);
  revalidateSchoolDashboard(user.schoolId);
  // `listAralTeachers` builds each teacher's `advisoryLabel` from
  // `advisorySection.name`, so a rename changes that cached list without
  // touching a single `User` row. Nothing else here busts `schoolTeachers`,
  // and every ARAL tutor picker would keep the old section name for the
  // entry's remaining TTL.
  revalidateSchoolTeachers(user.schoolId);
  return { ok: true };
}, { verb: "rename the section" });

export const deleteSection = action("deleteSection", async (formData: FormData): Promise<DeleteSectionResult> => {
  const user = await requireSchoolUser("SCHOOL_HEAD");

  const parsed = {
    data: parseInput(sectionIdSchema, {
      sectionId: formData.get("sectionId"),
    }),
  };

  const section = await prisma.section.findFirst({
    where: {
      id: parsed.data.sectionId,
      schoolId: user.schoolId,
      deletedAt: null,
    },
  });
  if (!section) throw resourceNotFound("Section");

  const { teacherIds: affectedTeacherIds, gradeDeactivated } = await prisma.$transaction(async (tx) => {
    // A section with learners in it cannot be removed: nulling their pointers
    // used to leave them with no section and no warning. Counted inside the
    // transaction so a learner placed a moment ago is not missed. "Placed" is
    // either half of the data model: the Learner pointer, or an ACTIVE
    // Enrollment row (the two are kept in step, but a stale one must still
    // block). Archived and soft-deleted learners are not on any roster, so they
    // do not block, and their pointers are still cleared below as before.
    const placed = await tx.learner.count({
      where: {
        schoolId: user.schoolId,
        deletedAt: null,
        archivedAt: null,
        OR: [
          { sectionId: section.id },
          { enrollments: { some: { sectionId: section.id, status: "ACTIVE" } } },
        ],
      },
    });
    if (placed > 0) {
      throw new AppError("SECTION_HAS_LEARNERS", {
        params: {
          learners: `${placed} ${placed === 1 ? "learner" : "learners"}`,
          section: section.name,
        },
      });
    }

    await tx.section.update({
      where: { id: section.id },
      data: { deletedAt: new Date() },
    });

    await tx.learner.updateMany({
      where: { sectionId: section.id },
      data: { sectionId: null },
    });

    await tx.enrollment.updateMany({
      where: { sectionId: section.id },
      data: { sectionId: null },
    });

    // Advisory pointer must not survive its section: the section is only
    // soft-deleted, so the FK stays valid and the teacher would otherwise keep
    // an advisory slot on a section nobody can see.
    // Read the advisers first — once the pointer is null there is no way back
    // to who they were, and their caches have to be busted below.
    const advisers = await tx.user.findMany({
      where: { advisorySectionId: section.id },
      select: { id: true },
    });
    await tx.user.updateMany({
      where: { advisorySectionId: section.id },
      data: { advisorySectionId: null },
    });

    // Drop teacher↔section links, then disconnect taughtGrades when a teacher
    // has no remaining active sections in this grade.
    const assigned = await tx.teacherSection.findMany({
      where: { sectionId: section.id },
      select: { teacherId: true },
    });
    await tx.teacherSection.deleteMany({ where: { sectionId: section.id } });

    const teacherIds = [...new Set(assigned.map((a) => a.teacherId))];
    for (const teacherId of teacherIds) {
      const remainingInGrade = await tx.teacherSection.count({
        where: {
          teacherId,
          section: {
            gradeLevelId: section.gradeLevelId,
            deletedAt: null,
          },
        },
      });
      if (remainingInGrade === 0) {
        await tx.user.update({
          where: { id: teacherId },
          data: {
            taughtGrades: { disconnect: { id: section.gradeLevelId } },
          },
        });
      }
    }

    // A grade with no section left is deactivated with its last one (owner
    // 2026-12-02). Not while learners remain in the grade without a section:
    // a grade that holds learners is never switched off (`archiveGradeLevel`).
    const sectionsLeft = await tx.section.count({
      where: { gradeLevelId: section.gradeLevelId, deletedAt: null },
    });
    let deactivated = false;
    const unlinked: string[] = [];
    if (sectionsLeft === 0) {
      const learnersInGrade = await tx.learner.count({
        where: { gradeLevelId: section.gradeLevelId, schoolId: user.schoolId, deletedAt: null },
      });
      if (learnersInGrade === 0) {
        await tx.gradeLevel.update({
          where: { id: section.gradeLevelId },
          data: { deletedAt: new Date() },
        });
        // The legacy `taughtGrades` mirror, as `archiveGradeLevel` clears it.
        const linked = await tx.user.findMany({
          where: { taughtGrades: { some: { id: section.gradeLevelId } } },
          select: { id: true },
        });
        for (const t of linked) {
          await tx.user.update({
            where: { id: t.id },
            data: { taughtGrades: { disconnect: { id: section.gradeLevelId } } },
          });
          unlinked.push(t.id);
        }
        deactivated = true;
      }
    }

    return {
      teacherIds: [...new Set([...advisers.map((a) => a.id), ...teacherIds, ...unlinked])],
      gradeDeactivated: deactivated,
    };
  });

  await writeAudit({
    userId: user.id,
    schoolId: user.schoolId,
    action: AUDIT_ACTIONS.SECTION_DELETE,
    resource: "Section",
    resourceId: section.id,
    metadata: { schoolId: user.schoolId, sectionId: section.id, name: section.name },
  });
  if (gradeDeactivated) {
    await writeAudit({
      userId: user.id,
      schoolId: user.schoolId,
      action: AUDIT_ACTIONS.GRADE_LEVEL_ARCHIVE,
      resource: "GradeLevel",
      resourceId: section.gradeLevelId,
      metadata: {
        schoolId: user.schoolId,
        gradeLevelId: section.gradeLevelId,
        reason: "last_section_removed",
      },
    });
    revalidateSchoolsList();
  }

  revalidatePath(SCHOOL_HEAD_ROUTES.schoolGradeLevels);
  revalidateSchoolHeadTeachers(user.schoolId);
  revalidateSchoolDashboard(user.schoolId);
  // `teacherGradeScope` resolves a teacher's grades from the section they advise
  // (`deletedAt: null` + `adviser`), and this transaction breaks that both ways:
  // it soft-deletes the section and nulls `advisorySectionId`. Nothing else here
  // busts a teacher tag, so the shell would keep offering a dead section for 300s
  // and the dashboard miscount for 60s. `TeacherSection` holders are included
  // defensively — no cached read consults that table today.
  for (const teacherId of affectedTeacherIds) {
    revalidateTeacherCaches(teacherId);
  }
  return gradeDeactivated ? { ok: true, gradeDeactivated: true } : { ok: true };
}, { verb: "remove the section" });

export const createNextLetterSection = action("createNextLetterSection", async (formData: FormData): Promise<ActionResult> => {
  const user = await requireSchoolUser("SCHOOL_HEAD");

  const { id: gradeLevelId } = await activeGradeFor(user, formData);

  const active = await prisma.section.findMany({
    where: { gradeLevelId, schoolId: user.schoolId, deletedAt: null },
    select: { name: true },
  });

  const letter = nextUnusedLetter(active.map((s) => s.name));
  if (!letter) return { ok: false, error: "All letters A–Z are already used" };

  const fd = new FormData();
  fd.set("gradeLevelId", gradeLevelId);
  fd.set("name", letter);
  return createSection(fd);
}, { verb: "create the section" });