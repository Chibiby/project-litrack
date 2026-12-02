import { describe, expect, it } from "vitest";
import {
  aralProgramStats,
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

describe("aralProgramStats", () => {
  const deped = (id: string, lastName: string) => ({
    ...tutor(id, lastName),
    kind: "DEPED" as const,
  });
  const volunteer = (id: string, lastName: string) => ({
    ...tutor(id, lastName),
    kind: "NON_DEPED" as const,
  });

  it("counts tutors, learners, DepEd tutors, volunteers and the average per tutor", () => {
    const a = deped("a", "Abad");
    const b = volunteer("b", "Bato");
    const groups = groupAralLearnersByTutor([
      learner("1", "One", a),
      learner("2", "Two", a),
      learner("3", "Three", a),
      learner("4", "Four", b),
      learner("5", "Five", null),
    ]);
    const stats = aralProgramStats(groups);
    expect(stats).toMatchObject({ tutors: 2, learners: 5, deped: 1, volunteers: 1, averagePerTutor: 2 });
  });

  it("rounds the average to one decimal and is null with no tutors", () => {
    const a = deped("a", "Abad");
    const b = deped("b", "Bato");
    const c = deped("c", "Cruz");
    const groups = groupAralLearnersByTutor([
      learner("1", "One", a),
      learner("2", "Two", a),
      learner("3", "Three", b),
      learner("4", "Four", c),
    ]);
    expect(aralProgramStats(groups).averagePerTutor).toBe(1.3);
    expect(aralProgramStats(groupAralLearnersByTutor([learner("1", "One", null)])).averagePerTutor).toBeNull();
  });

  it("rings the four tutors with the most learners, then the rest as Others", () => {
    const t = ["a", "b", "c", "d", "e", "f"].map((id) => deped(id, id.toUpperCase()));
    const counts = [1, 5, 2, 4, 3, 1];
    const rows = t.flatMap((tt, i) =>
      Array.from({ length: counts[i]! }, (_, k) => learner(`${tt.id}${k}`, `L${k}`, tt))
    );
    const ring = aralProgramStats(groupAralLearnersByTutor(rows)).ring;
    expect(ring.map((r) => [r.name, r.value])).toEqual([
      ["B, Ana", 5],
      ["D, Ana", 4],
      ["E, Ana", 3],
      ["C, Ana", 2],
      ["Others", 2],
    ]);
  });

  it("leaves Others out when there are four tutors or fewer", () => {
    const a = deped("a", "Abad");
    const ring = aralProgramStats(groupAralLearnersByTutor([learner("1", "One", a)])).ring;
    expect(ring.map((r) => r.name)).toEqual(["Abad, Ana"]);
  });
});
