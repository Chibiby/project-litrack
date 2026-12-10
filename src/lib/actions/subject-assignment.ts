"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSchoolUser } from "@/lib/auth/session";
import { action } from "@/lib/errors/action";
import { AppError, resourceNotFound } from "@/lib/errors/app-error";
import { parseInput } from "@/lib/errors/validation";
import { revalidateTeacherShell } from "@/lib/cache/revalidate";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { LLC_HREF } from "@/lib/nav/nav-config";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { assertSchoolYearOpen } from "@/lib/school-year/gate";
import { isAralVolunteerDesignation } from "@/lib/teachers/scope";
import { isAssignableSubject } from "@/lib/terms/llc";
import { getTermWindows, resolveTermWindow } from "@/lib/terms/windows";
import { assignSubjectSchema, saveLlcReportSchema } from "@/lib/validators/llc.schema";

const LOCKED_SUBJECT = "Only English and Filipino can be assigned right now.";

/** A live, assignable subject of this school. Another school's is "not found". */
async function loadOpenSubject(schoolId: string, id: string) {
  const subject = await prisma.termSubject.findFirst({
    where: { id, schoolId, deletedAt: null, gradeLevel: { deletedAt: null } },
    select: { id: true, name: true, gradeLevelId: true, gradeLevel: { select: { type: true } } },
  });
  if (!subject) throw resourceNotFound("Subject");
  if (!isAssignableSubject(subject.gradeLevel.type, subject.name)) {
    throw new AppError("VALIDATION_FAILED", { params: { message: LOCKED_SUBJECT } });
  }
  return subject;
}

/** School Head: set or clear the teacher of one grade's subject. */
export const assignSubjectTeacher = action(
  "assignSubjectTeacher",
  async (input: unknown): Promise<{ ok: true }> => {
    const user = await requireSchoolUser("SCHOOL_HEAD");
    const { termSubjectId, teacherId } = parseInput(assignSubjectSchema, input);
    const subject = await loadOpenSubject(user.schoolId, termSubjectId);

    const previous = await prisma.subjectAssignment.findUnique({
      where: { termSubjectId: subject.id },
      select: { teacherId: true },
    });

    if (teacherId === null) {
      await prisma.subjectAssignment.deleteMany({
        where: { termSubjectId: subject.id, schoolId: user.schoolId },
      });
    } else {
      const teacher = await prisma.user.findFirst({
        where: {
          id: teacherId,
          schoolId: user.schoolId,
          role: "TEACHER",
          approvalStatus: "APPROVED",
          isActive: true,
          deletedAt: null,
        },
        select: { id: true, teacherProfile: { select: { designation: true } } },
      });
      // Volunteers tutor ARAL learners only, so they handle no subject.
      if (!teacher || isAralVolunteerDesignation(teacher.teacherProfile?.designation)) {
        throw resourceNotFound("Teacher");
      }
      await prisma.subjectAssignment.upsert({
        where: { termSubjectId: subject.id },
        create: { schoolId: user.schoolId, termSubjectId: subject.id, teacherId },
        update: { teacherId },
      });
    }

    // The side menu's LLC Report row depends on holding a subject.
    for (const id of new Set([previous?.teacherId, teacherId])) {
      if (id) revalidateTeacherShell(id);
    }
    revalidatePath(SCHOOL_HEAD_ROUTES.subjectAssignment);
    revalidatePath(LLC_HREF);
    return { ok: true };
  },
  { verb: "save the subject teacher" }
);

/** The subject's assigned teacher: file or correct one section's LLC report for a term. */
export const saveLlcReport = action(
  "saveLlcReport",
  async (input: unknown): Promise<{ ok: true }> => {
    const user = await requireSchoolUser("TEACHER");
    if (user.role !== "TEACHER") {
      throw new AppError("AUTH_FORBIDDEN", { params: { what: "saving this report" } });
    }
    // Outside the Division Admin's active duration every school record is read-only.
    await assertSchoolYearOpen(user.schoolId);
    const data = parseInput(saveLlcReportSchema, input);

    const subject = await loadOpenSubject(user.schoolId, data.termSubjectId);
    const [assignment, section, year] = await Promise.all([
      prisma.subjectAssignment.findFirst({
        where: { termSubjectId: subject.id, teacherId: user.id, schoolId: user.schoolId },
        select: { id: true },
      }),
      prisma.section.findFirst({
        where: {
          id: data.sectionId,
          schoolId: user.schoolId,
          gradeLevelId: subject.gradeLevelId,
          deletedAt: null,
        },
        select: { id: true },
      }),
      prisma.schoolYear.findFirst({
        where: { schoolId: user.schoolId, isActive: true },
        select: {
          id: true,
          startDate: true,
          termWindowOverrides: {
            select: { term: true, startKey: true, endKey: true, deadlineKey: true },
          },
        },
      }),
    ]);
    if (!assignment) throw resourceNotFound("Subject");
    if (!section) throw resourceNotFound("Section");
    if (!year) throw new AppError("SCHOOL_YEAR_NOT_ACTIVE");

    const window = resolveTermWindow(
      getTermWindows(year.startDate, year.termWindowOverrides),
      data.term
    );
    if (window && formatLocalDateKey(schoolToday()) < window.startKey) {
      throw new AppError("VALIDATION_FAILED", {
        params: { message: `${window.label} has not started yet.` },
      });
    }

    const values = { tested: data.tested, items: data.items, submittedById: user.id };
    await prisma.llcReport.upsert({
      where: {
        schoolYearId_termSubjectId_sectionId_term: {
          schoolYearId: year.id,
          termSubjectId: subject.id,
          sectionId: section.id,
          term: data.term,
        },
      },
      create: {
        schoolId: user.schoolId,
        schoolYearId: year.id,
        termSubjectId: subject.id,
        sectionId: section.id,
        term: data.term,
        ...values,
      },
      update: values,
    });

    revalidatePath(LLC_HREF);
    revalidatePath(SCHOOL_HEAD_ROUTES.subjectAssignment);
    return { ok: true };
  },
  { verb: "save the LLC report" }
);
