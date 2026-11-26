"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { learnerUpdateSchema } from "@/lib/validators/learner.schema";
import type { LearnerFormDefaults } from "@/components/forms/learner-form";
import {
  applyLearnerProfileUpdate,
  learnerFormToObject,
} from "@/lib/learners/apply-update";
import { revalidateLearnerScoped } from "@/lib/cache/revalidate";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
import { action } from "@/lib/errors/action";
import { resourceNotFound } from "@/lib/errors/app-error";
import { parseInput } from "@/lib/errors/validation";
import { assertSchoolYearOpen } from "@/lib/school-year/gate";

type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * A Division or Developer Admin correcting a learner's profile from the
 * division learner directory.
 *
 * The same fields and the same reading-policy rules as the teacher's
 * `updateLearner` (both go through `applyLearnerProfileUpdate`); only the
 * guard differs. Super Admin is division-wide, so there is no school scope —
 * just the soft-delete filter. Placement (grade/section) is not editable here,
 * matching the teacher path: moving a learner is the School Head's transfer
 * flow, which keeps the active Enrollment row in step.
 *
 * No audit row: `LEARNER_UPDATE` is not a security record
 * (`SECURITY_AUDIT_ACTIONS`), so `writeAudit` would drop it anyway.
 */
export const updateLearnerAsAdmin = action(
  "updateLearnerAsAdmin",
  async (formData: FormData): Promise<ActionResult> => {
    await requireUser("SUPER_ADMIN");
    const parsed = parseInput(learnerUpdateSchema, learnerFormToObject(formData));

    const learner = await prisma.learner.findFirst({
      where: { id: parsed.id, deletedAt: null },
      include: { gradeLevel: { select: { type: true } } },
    });
    if (!learner) throw resourceNotFound("Learner");
    // Outside the Division Admin's active duration every school record is read-only.
    await assertSchoolYearOpen(learner.schoolId);

    const refused = await applyLearnerProfileUpdate(learner, parsed);
    if (refused) return { ok: false, error: refused };

    revalidatePath(ADMIN_ROUTES.learners);
    revalidatePath(`${ADMIN_ROUTES.learners}/${learner.id}`);
    revalidatePath(`/teacher/grade/${learner.gradeLevelId}`);
    revalidatePath("/teacher/learners");
    revalidateLearnerScoped({
      schoolId: learner.schoolId,
      teacherId: learner.teacherId,
      aralTeacherId: learner.aralTeacherId,
      adminDashboard: true,
    });
    return { ok: true };
  },
  { verb: "save the learner" }
);

const learnerIdSchema = z.object({
  learnerId: z.string().trim().min(1, "That learner could not be found.").max(64, "That learner could not be found."),
});

/** One learner's full profile for the Learners page side panel. Dates are ISO strings. */
export type AdminLearnerProfile = {
  id: string;
  fullName: string;
  gradeLevelId: string;
  gradeType: string;
  sectionName: string | null;
  school: { name: string; district: string | null };
  adviserName: string | null;
  aralTutorName: string | null;
  isAralLearner: boolean;
  archived: boolean;
  /** Every field the Edit form reads, so the panel can open it in place. */
  form: LearnerFormDefaults;
  enrollments: {
    id: string;
    status: string;
    enrolledAt: string;
    endedAt: string | null;
    schoolYear: string;
    gradeType: string;
    sectionName: string | null;
    teacherName: string | null;
  }[];
};

/**
 * Loads the learner picked in the division directory, for the side panel.
 * Same read as the profile page: division-wide (no school scope), soft-deleted
 * learners excluded. A missing id reads as "not found", never as an error that
 * says more.
 */
export const getAdminLearnerProfile = action(
  "getAdminLearnerProfile",
  async (learnerId: string): Promise<{ ok: true; data: AdminLearnerProfile }> => {
    await requireUser("SUPER_ADMIN");
    const parsed = parseInput(learnerIdSchema, { learnerId });

    const l = await prisma.learner.findFirst({
      where: { id: parsed.learnerId, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        firstName: true,
        middleName: true,
        lastName: true,
        age: true,
        gender: true,
        nutritionalStatus: true,
        ethnicity: true,
        ethnicityOther: true,
        secondaryEthnicity: true,
        secondaryEthnicityOther: true,
        englishReadingProfile: true,
        englishFrustrationSubtypes: true,
        filipinoReadingProfile: true,
        filipinoFrustrationSubtypes: true,
        governmentBenefits: true,
        parentEducation: true,
        modeOfTransportation: true,
        distanceHomeToSchool: true,
        previousTransfers: true,
        transferDetails: true,
        isAralLearner: true,
        archivedAt: true,
        gradeLevelId: true,
        gradeLevel: { select: { type: true } },
        section: { select: { name: true } },
        school: { select: { name: true, district: true } },
        teacher: { select: { fullName: true } },
        aralTeacher: { select: { fullName: true } },
        enrollments: {
          select: {
            id: true,
            status: true,
            enrolledAt: true,
            endedAt: true,
            schoolYear: { select: { label: true } },
            gradeLevel: { select: { type: true } },
            section: { select: { name: true } },
            teacher: { select: { fullName: true } },
          },
          orderBy: { enrolledAt: "desc" },
          take: 20,
        },
      },
    });
    if (!l) throw resourceNotFound("Learner");

    return {
      ok: true,
      data: {
        id: l.id,
        fullName: l.fullName,
        gradeLevelId: l.gradeLevelId,
        gradeType: l.gradeLevel.type,
        sectionName: l.section?.name ?? null,
        school: l.school,
        adviserName: l.teacher?.fullName ?? null,
        aralTutorName: l.aralTeacher?.fullName ?? null,
        isAralLearner: l.isAralLearner,
        archived: l.archivedAt !== null,
        form: {
          id: l.id,
          firstName: l.firstName,
          middleName: l.middleName,
          lastName: l.lastName,
          age: l.age,
          gender: l.gender,
          nutritionalStatus: l.nutritionalStatus,
          ethnicity: l.ethnicity,
          ethnicityOther: l.ethnicityOther,
          secondaryEthnicity: l.secondaryEthnicity,
          secondaryEthnicityOther: l.secondaryEthnicityOther,
          englishReadingProfile: l.englishReadingProfile,
          englishFrustrationSubtypes: l.englishFrustrationSubtypes,
          filipinoReadingProfile: l.filipinoReadingProfile,
          filipinoFrustrationSubtypes: l.filipinoFrustrationSubtypes,
          governmentBenefits: l.governmentBenefits,
          parentEducation: l.parentEducation,
          modeOfTransportation: l.modeOfTransportation,
          distanceHomeToSchool: l.distanceHomeToSchool,
          previousTransfers: l.previousTransfers,
          transferDetails: l.transferDetails,
        },
        enrollments: l.enrollments.map((e) => ({
          id: e.id,
          status: e.status,
          enrolledAt: e.enrolledAt.toISOString(),
          endedAt: e.endedAt?.toISOString() ?? null,
          schoolYear: e.schoolYear.label,
          gradeType: e.gradeLevel.type,
          sectionName: e.section?.name ?? null,
          teacherName: e.teacher?.fullName ?? null,
        })),
      },
    };
  },
  { verb: "load the learner" }
);
