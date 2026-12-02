import { describe, expect, it } from "vitest";
import {
  groupAralLearnersByTutor,
  type AralLearnerSource,
} from "@/components/school-head/aral-program/tutors";

const tutor = (id: string, lastName: string, extra: Partial<{ isActive: boolean; deletedAt: Date | null }> = {}) => ({
  id,
  firstName: "Ana",
  lastName,
  isActive: true,
  deletedAt: null,
  ...extra,
});

const learner = (
  id: string,
  lastName: string,
  aralTeacher: AralLearnerSource["aralTeacher"],
  extra: Partial<AralLearnerSource> = {}
): AralLearnerSource => ({
  id,
  firstName: "Juan",
  lastName,
  aralEnrolledAt: null,
  gradeLabel: "Grade 3",
  sectionName: "Rizal",
  adviser: null,
  aralTeacher,
  ...extra,
});

describe("groupAralLearnersByTutor", () => {
  it("groups learners under their tutor, tutors and learners both by name", () => {
    const reyes = tutor("t-reyes", "Reyes");
    const cruz = tutor("t-cruz", "Cruz");
    const { tutors, unassigned } = groupAralLearnersByTutor([
      learner("l1", "Santos", reyes),
      learner("l2", "Bautista", cruz),
      learner("l3", "Aquino", reyes),
    ]);

    expect(tutors.map((t) => t.name)).toEqual(["Cruz, Ana", "Reyes, Ana"]);
    expect(tutors[1].learners.map((l) => l.name)).toEqual(["Aquino, Juan", "Santos, Juan"]);
    expect(unassigned).toEqual([]);
  });

  it("keeps learners with no tutor apart instead of inventing a tutor", () => {
    const { tutors, unassigned } = groupAralLearnersByTutor([
      learner("l1", "Santos", null),
      learner("l2", "Aquino", null),
    ]);
    expect(tutors).toEqual([]);
    expect(unassigned.map((l) => l.id)).toEqual(["l2", "l1"]);
  });

  it("marks a deactivated or removed tutor inactive", () => {
    const { tutors } = groupAralLearnersByTutor([
      learner("l1", "Santos", tutor("t1", "Off", { isActive: false })),
      learner("l2", "Aquino", tutor("t2", "Gone", { deletedAt: new Date("2026-11-01T00:00:00Z") })),
      learner("l3", "Bautista", tutor("t3", "On")),
    ]);
    expect(Object.fromEntries(tutors.map((t) => [t.id, t.inactive]))).toEqual({
      t1: true,
      t2: true,
      t3: false,
    });
  });

  it("carries placement, adviser and ARAL start date through", () => {
    const since = new Date("2026-06-10T02:00:00Z");
    const { tutors } = groupAralLearnersByTutor([
      learner("l1", "Santos", tutor("t1", "Reyes"), {
        aralEnrolledAt: since,
        sectionName: null,
        adviser: { firstName: "Maria", lastName: "Lopez" },
      }),
    ]);
    expect(tutors[0].learners[0]).toEqual({
      id: "l1",
      name: "Santos, Juan",
      gradeLabel: "Grade 3",
      sectionName: null,
      adviserName: "Lopez, Maria",
      aralSince: since.toISOString(),
    });
  });
});
