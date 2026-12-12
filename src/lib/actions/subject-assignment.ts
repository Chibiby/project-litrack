"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSchoolUser } from "@/lib/auth/session";
import { action } from "@/lib/errors/action";
import { AppError, resourceNotFound } from "@/lib/errors/app-error";
import { parseInput } from "@/lib/errors/validation";
import { revalidateSchoolTeacherTasks, revalidateTeacherShell } from "@/lib/cache/revalidate";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { LLC_HREF } from "@/lib/nav/nav-config";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { assertSchoolYearOpen } from "@/lib/school-year/gate";
import { isAralVolunteerDesignation } from "@/lib/teachers/scope";
import { isAssignableSubject, readLlcItems } from "@/lib/terms/llc";
import { llcCompetencyList } from "@/lib/terms/llc-competencies";
import { getTermWindows, resolveTermWindow, type TermPeriodValue } from "@/lib/terms/windows";
import {
  assignSubjectSchema,
  saveLlcFeedbackSchema,
  saveLlcReportSchema,
} from "@/lib/validators/llc.schema";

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
    // Holding a subject makes the LLC task apply on the Teacher Tasks monitor.
    revalidateSchoolTeacherTasks(user.schoolId);
    return { ok: true };
  },
  { verb: "save the subject teacher" }
);

/**
 * The teacher's own open subject for one term, with the term's competency
 * list. Refuses a subject not assigned to them, a term that has not started,
 * and a term with no list yet (owner 2026-12-12: locked until the list exists).
 */
async function loadTeacherLlcTerm(
  user: { id: string; schoolId: string },
  termSubjectId: string,
  term: TermPeriodValue
) {
  const subject = await loadOpenSubject(user.schoolId, termSubjectId);
  const [assignment, year] = await Promise.all([
    prisma.subjectAssignment.findFirst({
      where: { termSubjectId: subject.id, teacherId: user.id, schoolId: user.schoolId },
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
  if (!year) throw new AppError("SCHOOL_YEAR_NOT_ACTIVE");

  const window = resolveTermWindow(getTermWindows(year.startDate, year.termWindowOverrides), term);
  if (window && formatLocalDateKey(schoolToday()) < window.startKey) {
    throw new AppError("VALIDATION_FAILED", {
      params: { message: `${window.label} has not started yet.` },
    });
  }
  const list = llcCompetencyList(subject.name, subject.gradeLevel.type, term);
  if (!list) {
    throw new AppError("VALIDATION_FAILED", {
      params: { message: "This term has no competency list yet." },
    });
  }
  return { subject, year, list };
}

/** Live sections of the subject's grade, and how many have a percent report for the term. */
async function llcTermProgress(
  schoolId: string,
  schoolYearId: string,
  subject: { id: string; gradeLevelId: string },
  term: TermPeriodValue
) {
  const [sections, reports, feedback] = await Promise.all([
    prisma.section.findMany({
      where: { schoolId, gradeLevelId: subject.gradeLevelId, deletedAt: null },
      select: { id: true },
    }),
    prisma.llcReport.findMany({
      where: { schoolId, schoolYearId, termSubjectId: subject.id, term },
      select: { sectionId: true, items: true },
    }),
    prisma.llcFeedback.findFirst({
      where: { schoolId, schoolYearId, termSubjectId: subject.id, term },
      select: { id: true },
    }),
  ]);
  const filed = new Set(
    reports.filter((r) => readLlcItems(r.items) !== null).map((r) => r.sectionId)
  );
  const sectionsLeft = sections.filter((s) => !filed.has(s.id)).length;
  return { sectionsLeft, feedbackDone: feedback !== null };
}

function revalidateLlc(schoolId: string) {
  revalidatePath(LLC_HREF);
  revalidatePath(SCHOOL_HEAD_ROUTES.subjectAssignment);
  revalidatePath("/teacher");
  revalidateSchoolTeacherTasks(schoolId);
}

/**
 * Subject teacher: file or replace one section's LLC report for one term.
 * One percent per competency of the term's list: the share of learners who
 * did not master it.
 */
export const saveLlcReport = action(
  "saveLlcReport",
  async (
    input: unknown
  ): Promise<{ ok: true; sectionsLeft: number; feedbackDone: boolean }> => {
    const user = await requireSchoolUser("TEACHER");
    if (user.role !== "TEACHER") {
      throw new AppError("AUTH_FORBIDDEN", { params: { what: "saving this report" } });
    }
    // Outside the Division Admin's active duration every school record is read-only.
    await assertSchoolYearOpen(user.schoolId);
    const data = parseInput(saveLlcReportSchema, input);
    const { subject, year, list } = await loadTeacherLlcTerm(user, data.termSubjectId, data.term);

    const section = await prisma.section.findFirst({
      where: {
        id: data.sectionId,
        schoolId: user.schoolId,
        gradeLevelId: subject.gradeLevelId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!section) throw resourceNotFound("Section");

    // Exactly the term's list, each competency once, saved in list order.
    const sent = new Map(data.items.map((i) => [i.competency, i.percent]));
    const labels = list.flatMap((g) => g.items.map((c) => c.label));
    if (sent.size !== data.items.length || sent.size !== labels.length || labels.some((l) => !sent.has(l))) {
      throw new AppError("VALIDATION_FAILED", {
        params: { message: "The competency list changed. Reload the page and try again." },
      });
    }
    const items = labels.map((competency) => ({ competency, percent: sent.get(competency)! }));

    const values = { tested: null, items, submittedById: user.id };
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

    const progress = await llcTermProgress(user.schoolId, year.id, subject, data.term);
    revalidateLlc(user.schoolId);
    return { ok: true, ...progress };
  },
  { verb: "save the LLC report" }
);

/**
 * Subject teacher: the closing feedback on one subject's reports for one term.
 * Opens once every section has its report.
 */
export const saveLlcFeedback = action(
  "saveLlcFeedback",
  async (input: unknown): Promise<{ ok: true }> => {
    const user = await requireSchoolUser("TEACHER");
    if (user.role !== "TEACHER") {
      throw new AppError("AUTH_FORBIDDEN", { params: { what: "saving this feedback" } });
    }
    await assertSchoolYearOpen(user.schoolId);
    const data = parseInput(saveLlcFeedbackSchema, input);
    const { subject, year } = await loadTeacherLlcTerm(user, data.termSubjectId, data.term);

    const { sectionsLeft } = await llcTermProgress(user.schoolId, year.id, subject, data.term);
    if (sectionsLeft > 0) {
      throw new AppError("VALIDATION_FAILED", {
        params: {
          message: `File the report of every section first (${sectionsLeft} left).`,
        },
      });
    }

    const values = { hardest: data.hardest, practices: data.practices, submittedById: user.id };
    await prisma.llcFeedback.upsert({
      where: {
        schoolYearId_termSubjectId_term: {
          schoolYearId: year.id,
          termSubjectId: subject.id,
          term: data.term,
        },
      },
      create: {
        schoolId: user.schoolId,
        schoolYearId: year.id,
        termSubjectId: subject.id,
        term: data.term,
        ...values,
      },
      update: values,
    });

    revalidateLlc(user.schoolId);
    return { ok: true };
  },
  { verb: "save the LLC feedback" }
);
