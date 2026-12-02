/**
 * The School Head's ARAL program list: the school's ARAL learners grouped by
 * their ARAL tutor. Pure so the page query stays one plain select and the
 * grouping and ordering rules can be tested alone.
 */

export type AralTutorLearner = {
  id: string;
  name: string;
  gradeLabel: string;
  sectionName: string | null;
  adviserName: string | null;
  /** When the learner joined ARAL (ISO instant), or null when not recorded. */
  aralSince: string | null;
};

export type AralTutor = {
  id: string;
  name: string;
  /** Deactivated or removed: still listed, because the learners still point at them. */
  inactive: boolean;
  learners: AralTutorLearner[];
};

type Person = { firstName: string; lastName: string };

export type AralLearnerSource = Person & {
  id: string;
  aralEnrolledAt: Date | null;
  gradeLabel: string;
  sectionName: string | null;
  adviser: Person | null;
  aralTeacher: (Person & { id: string; isActive: boolean; deletedAt: Date | null }) | null;
};

export type AralTutorGroups = {
  tutors: AralTutor[];
  /** ARAL learners no tutor has been designated for yet. */
  unassigned: AralTutorLearner[];
};

export function personName(p: Person): string {
  return `${p.lastName.trim()}, ${p.firstName.trim()}`;
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, "en", { sensitivity: "base" });

export function groupAralLearnersByTutor(rows: readonly AralLearnerSource[]): AralTutorGroups {
  const tutors = new Map<string, AralTutor>();
  const unassigned: AralTutorLearner[] = [];

  for (const row of rows) {
    const learner: AralTutorLearner = {
      id: row.id,
      name: personName(row),
      gradeLabel: row.gradeLabel,
      sectionName: row.sectionName,
      adviserName: row.adviser ? personName(row.adviser) : null,
      aralSince: row.aralEnrolledAt?.toISOString() ?? null,
    };
    const t = row.aralTeacher;
    if (!t) {
      unassigned.push(learner);
      continue;
    }
    let tutor = tutors.get(t.id);
    if (!tutor) {
      tutor = {
        id: t.id,
        name: personName(t),
        inactive: !t.isActive || Boolean(t.deletedAt),
        learners: [],
      };
      tutors.set(t.id, tutor);
    }
    tutor.learners.push(learner);
  }

  for (const tutor of tutors.values()) tutor.learners.sort(byName);
  return {
    tutors: [...tutors.values()].sort(byName),
    unassigned: unassigned.sort(byName),
  };
}
