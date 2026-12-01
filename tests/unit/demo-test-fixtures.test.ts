import { beforeEach, describe, expect, it, vi } from "vitest";
import { GRADE_TEACHERS, testLabPersonaEmail } from "@/lib/test-lab/personas";
import { isReadingValueAllowedForGrade } from "@/lib/reading/policy";

/**
 * Page Test Lab fixtures (docs/test-lab-spec.md, T2) — `prepareTestLabFixtures`
 * and the `prepareTestLab` action that wraps it.
 *
 * What is pinned here:
 *   - `assertTestableSchool` is a genuine second check: even a school
 *     `findDemoSchools()` claims to have found is refused, and nothing is
 *     written, if that fresh lookup disagrees.
 *   - Every write is idempotent: calling `prepareTestLabFixtures` twice
 *     creates no second School Year, grade, section, auth user or learner.
 *   - `prepareTestLab` asks `requireUser("SUPER_ADMIN")` before touching
 *     `findDemoSchools` or anything else.
 *   - The `TEST_LAB_PREPARE` audit row carries ids and counts only — never an
 *     email, a name, or the generated teacher password.
 */

// ── fake tables ──────────────────────────────────────────────────────────

type School = { id: string; isDemo: boolean; deletedAt: Date | null };
type Year = { id: string; schoolId: string; label: string; isActive: boolean; startDate: Date; endDate: Date };
type Grade = { id: string; schoolId: string; type: string; deletedAt: Date | null };
type Sec = { id: string; schoolId: string; gradeLevelId: string; name: string; adviserId: string | null; deletedAt: Date | null };
type Usr = {
  id: string;
  authId: string;
  email: string;
  role: string;
  schoolId: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  isActive: boolean;
  mustChangePassword: boolean;
  profileCompleted: boolean;
  approvalStatus: string | null;
  approvedAt: Date | null;
  approvedById: string | null;
  deletedAt: Date | null;
  registeredAsAralVolunteer?: boolean;
};
type Profile = {
  userId: string;
  advisoryMode: string;
  designation?: string;
  employmentType?: string;
};
type LearnerRow = {
  id: string;
  schoolId: string;
  gradeLevelId: string;
  sectionId: string;
  teacherId: string;
  aralTeacherId: string | null;
  isAralLearner: boolean;
  firstName: string;
  lastName: string;
  fullName: string;
  deletedAt: Date | null;
};
type EnrollmentRow = {
  id: string;
  learnerId: string;
  schoolId: string;
  schoolYearId: string;
  gradeLevelId: string;
  sectionId: string;
  teacherId: string;
  status: string;
};

let schools: School[];
let years: Year[];
let grades: Grade[];
let sections: Sec[];
let users: Usr[];
let profiles: Profile[];
let learners: LearnerRow[];
let enrollments: EnrollmentRow[];
let assignments: { userId: string; district: string }[] = [];
let idCounter = 0;

function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

function matches<T extends Record<string, unknown>>(row: T, where: Record<string, unknown>): boolean {
  for (const [key, value] of Object.entries(where)) {
    if (value === undefined) continue;
    if (value !== null && typeof value === "object" && "in" in (value as Record<string, unknown>)) {
      const list = (value as { in: unknown[] }).in;
      if (!list.includes(row[key])) return false;
    } else if (row[key] !== value) {
      return false;
    }
  }
  return true;
}

const prismaMock = {
  school: {
    findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      const row = schools.find((s) => matches(s, where));
      return row ? { isDemo: row.isDemo } : null;
    }),
  },
  schoolYear: {
    findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      return years.find((y) => matches(y, where)) ?? null;
    }),
    create: vi.fn(async ({ data }: { data: Omit<Year, "id"> }) => {
      const row: Year = { id: nextId("year"), ...data };
      years.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Year> }) => {
      const row = years.find((y) => y.id === where.id);
      if (!row) throw new Error("year not found");
      Object.assign(row, data);
      return row;
    }),
  },
  gradeLevel: {
    findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      return grades.find((g) => matches(g, where)) ?? null;
    }),
    findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      return grades.filter((g) => matches(g, where));
    }),
    create: vi.fn(async ({ data }: { data: { schoolId: string; type: string } }) => {
      const row: Grade = { id: nextId("grade"), deletedAt: null, ...data };
      grades.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Grade> }) => {
      const row = grades.find((g) => g.id === where.id);
      if (!row) throw new Error("grade not found");
      Object.assign(row, data);
      return row;
    }),
  },
  section: {
    findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      return sections.find((s) => matches(s, where)) ?? null;
    }),
    findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      return sections.filter((s) => matches(s, where)).map((s) => ({ id: s.id, gradeLevelId: s.gradeLevelId }));
    }),
    create: vi.fn(async ({ data }: { data: { schoolId: string; gradeLevelId: string; name: string } }) => {
      const row: Sec = { id: nextId("section"), adviserId: null, deletedAt: null, ...data };
      sections.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Sec> }) => {
      const row = sections.find((s) => s.id === where.id);
      if (!row) throw new Error("section not found");
      Object.assign(row, data);
      return row;
    }),
  },
  user: {
    findFirst: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      // `districtAssignments: { some, every }` on the demo district admin.
      const { districtAssignments, ...rest } = where as {
        districtAssignments?: { some: { district: string }; every: { district: string } };
      };
      return (
        users.find((u) => {
          if (!matches(u, rest)) return false;
          if (!districtAssignments) return true;
          const mine = assignments.filter((a) => a.userId === u.id);
          return (
            mine.some((a) => a.district === districtAssignments.some.district) &&
            mine.every((a) => a.district === districtAssignments.every.district)
          );
        }) ?? null
      );
    }),
    findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      return users.filter((u) => matches(u, where));
    }),
    create: vi.fn(async ({ data }: { data: Partial<Usr> & { authId: string; email: string; role: string } }) => {
      const row: Usr = {
        id: nextId("user"),
        schoolId: null,
        approvalStatus: null,
        approvedAt: null,
        approvedById: null,
        deletedAt: null,
        isActive: false,
        mustChangePassword: false,
        profileCompleted: false,
        firstName: "",
        lastName: "",
        fullName: "",
        ...data,
      } as Usr;
      users.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Usr> }) => {
      const row = users.find((u) => u.id === where.id);
      if (!row) throw new Error("user not found");
      Object.assign(row, data);
      return row;
    }),
  },
  teacherProfile: {
    create: vi.fn(async ({ data }: { data: Profile }) => {
      profiles.push(data);
      return data;
    }),
  },
  learner: {
    findMany: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      return learners.filter((l) => matches(l, where));
    }),
    create: vi.fn(async ({ data }: { data: Omit<LearnerRow, "id" | "deletedAt"> }) => {
      const row: LearnerRow = { id: nextId("learner"), deletedAt: null, ...data };
      learners.push(row);
      return row;
    }),
    update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<LearnerRow> }) => {
      const row = learners.find((l) => l.id === where.id);
      if (!row) throw new Error("learner not found");
      Object.assign(row, data);
      return row;
    }),
  },
  enrollment: {
    create: vi.fn(async ({ data }: { data: Omit<EnrollmentRow, "id"> }) => {
      const row: EnrollmentRow = { id: nextId("enrollment"), ...data };
      enrollments.push(row);
      return row;
    }),
  },
  districtAdminAssignment: {
    deleteMany: vi.fn(async ({ where }: { where: { userId: string; district: { not: string } } }) => {
      const before = assignments.length;
      assignments = assignments.filter(
        (a) => !(a.userId === where.userId && a.district !== where.district.not)
      );
      return { count: before - assignments.length };
    }),
    upsert: vi.fn(
      async ({ create }: { create: { userId: string; district: string; createdById?: string } }) => {
        const found = assignments.find((a) => a.userId === create.userId && a.district === create.district);
        if (found) return found;
        const row = { userId: create.userId, district: create.district };
        assignments.push(row);
        return row;
      }
    ),
  },
  $transaction: vi.fn(async (cb: (tx: typeof prismaMock) => unknown) => cb(prismaMock)),
};

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));

// ── other collaborators ─────────────────────────────────────────────────

const findDemoSchoolsMock = vi.fn(async (): Promise<{ id: string }[]> => []);
vi.mock("@/lib/demo/provision", () => ({
  findDemoSchools: () => findDemoSchoolsMock(),
  provisionDemoTenant: vi.fn(async () => ({ ok: true, schools: [], initialPassword: "123456" })),
  resetDemoTenant: vi.fn(),
}));

let authUserCounter = 0;
const createUserMock = vi.fn(async (_input?: unknown, _db?: unknown) => {
  authUserCounter += 1;
  return { authId: `auth-${authUserCounter}` };
});
vi.mock("@/lib/auth/identity", () => ({
  createIdentity: (input: unknown, db?: unknown) => createUserMock(input, db),
}));
// `@/lib/auth/test-lab` reads the impersonation session, which pulls in the
// Better Auth server instance; nothing here exercises it.
vi.mock("@/lib/auth/impersonation-session", () => ({
  readImpersonation: vi.fn(async () => null),
}));
// bcrypt is irrelevant here; a deterministic stand-in keeps the input visible.
vi.mock("@/lib/auth/password-hash", () => ({
  hashPassword: async (plain: string) => `hashed(${plain})`,
}));

const setTeacherAdvisoryMock = vi.fn(
  async (_tx: unknown, params: { teacherId: string; change: { op: string; sectionId?: string } }) => {
    if (params.change.op === "add" && params.change.sectionId) {
      const section = sections.find((s) => s.id === params.change.sectionId);
      if (section) section.adviserId = params.teacherId;
    }
    return { sectionIds: [], gradeLevelIds: [] };
  }
);
vi.mock("@/lib/teachers/section-assignment", () => ({
  setTeacherAdvisory: (...args: unknown[]) =>
    setTeacherAdvisoryMock(...(args as [unknown, { teacherId: string; change: { op: string; sectionId?: string } }])),
}));

const writeAuditMock = vi.fn(async (_entry?: unknown) => {});
vi.mock("@/lib/audit", () => ({
  writeAudit: (...args: unknown[]) => writeAuditMock(...args),
  AUDIT_ACTIONS: { TEST_LAB_PREPARE: "TEST_LAB_PREPARE" },
}));

const requireUserMock = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireUser: (...args: unknown[]) => requireUserMock(...args),
  // Tier is covered in tests/unit/auth/developer-admin-guard.test.ts.
  requireDeveloperAdmin: () => requireUserMock("SUPER_ADMIN"),
}));

const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...args: unknown[]) => revalidatePathMock(...args) }));

vi.mock("@/lib/cache/revalidate", () => ({
  revalidateAdminDashboard: vi.fn(),
  revalidateSchoolsList: vi.fn(),
}));

vi.mock("@/lib/settings/system-settings", () => ({
  writeSetting: vi.fn(),
}));

const { prepareTestLabFixtures, findTestLabFixtures } = await import("@/lib/demo/test-fixtures");
const { prepareTestLab } = await import("@/lib/actions/demo");
const { redirect } = await import("next/navigation");

const SCHOOL_ID = "school-demo-1";
const ADMIN_ID = "admin-1";
const HEAD_EMAIL = testLabPersonaEmail("head");

function seedLiveDemoSchool(): void {
  schools = [{ id: SCHOOL_ID, isDemo: true, deletedAt: null }];
  findDemoSchoolsMock.mockResolvedValue([{ id: SCHOOL_ID }, { id: "demo-school-2" }]);
}

beforeEach(() => {
  vi.clearAllMocks();
  idCounter = 0;
  authUserCounter = 0;
  schools = [];
  years = [];
  grades = [];
  sections = [];
  users = [];
  profiles = [];
  learners = [];
  enrollments = [];
  assignments = [];
  findDemoSchoolsMock.mockResolvedValue([]);
});

describe("prepareTestLabFixtures — refusal", () => {
  it("refuses and writes nothing when the school found is not isDemo", async () => {
    // `findDemoSchools()` reports a school, but the fresh `assertTestableSchool`
    // re-check says it is not demo — the defense-in-depth path.
    findDemoSchoolsMock.mockResolvedValue([{ id: SCHOOL_ID }]);
    schools = [{ id: SCHOOL_ID, isDemo: false, deletedAt: null }];

    await expect(prepareTestLabFixtures(ADMIN_ID)).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(years).toHaveLength(0);
    expect(grades).toHaveLength(0);
    expect(sections).toHaveLength(0);
    expect(users).toHaveLength(0);
    expect(learners).toHaveLength(0);
    expect(createUserMock).not.toHaveBeenCalled();
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("refuses when no demo school exists at all", async () => {
    findDemoSchoolsMock.mockResolvedValue([]);

    await expect(prepareTestLabFixtures(ADMIN_ID)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(years).toHaveLength(0);
  });
});

describe("prepareTestLabFixtures — idempotency", () => {
  it("creates the full fixture set once, and creates nothing new on a second run", async () => {
    seedLiveDemoSchool();
    users.push({
      id: "head-1",
      authId: "auth-head",
      email: HEAD_EMAIL,
      role: "SCHOOL_HEAD",
      schoolId: SCHOOL_ID,
      firstName: "",
      lastName: "",
      fullName: "[demo school 1]",
      isActive: true,
      mustChangePassword: true,
      profileCompleted: false,
      approvalStatus: null,
      approvedAt: null,
      approvedById: null,
      deletedAt: null,
    });

    const first = await prepareTestLabFixtures(ADMIN_ID);

    expect(first.prepared).toBe(true);
    expect(years).toHaveLength(1);
    // Kinder to Grade 10. Kinder and Grade 1 hold an A (multi-advisory) and a
    // B (grade adviser) section; every other grade holds one section.
    expect(grades).toHaveLength(11);
    expect(sections).toHaveLength(13);
    // Eighteen new auth users: the four kinds of teacher, the pending teacher,
    // the two approved-but-unprofiled teachers, the demo district admin and the
    // ten grade advisers.
    expect(users).toHaveLength(19);
    expect(createUserMock).toHaveBeenCalledTimes(18);
    expect(learners.length).toBeGreaterThan(0);
    expect(enrollments).toHaveLength(learners.length);
    // Every learner's Enrollment points at the same grade/section/teacher as
    // the Learner row itself.
    for (const learner of learners) {
      const enrollment = enrollments.find((e) => e.learnerId === learner.id);
      expect(enrollment?.gradeLevelId).toBe(learner.gradeLevelId);
      expect(enrollment?.sectionId).toBe(learner.sectionId);
      expect(enrollment?.teacherId).toBe(learner.teacherId);
      expect(enrollment?.status).toBe("ACTIVE");
    }

    const head = users.find((u) => u.email === HEAD_EMAIL);
    expect(head?.profileCompleted).toBe(true);
    expect(head?.mustChangePassword).toBe(false);

    const counts = {
      years: years.length,
      grades: grades.length,
      sections: sections.length,
      users: users.length,
      learners: learners.length,
      enrollments: enrollments.length,
    };

    const second = await prepareTestLabFixtures(ADMIN_ID);

    expect(years).toHaveLength(counts.years);
    expect(grades).toHaveLength(counts.grades);
    expect(sections).toHaveLength(counts.sections);
    expect(users).toHaveLength(counts.users);
    expect(learners).toHaveLength(counts.learners);
    expect(enrollments).toHaveLength(counts.enrollments);
    expect(createUserMock).toHaveBeenCalledTimes(18); // no new auth users
    expect(second).toEqual(first);
  });
});

describe("prepareTestLabFixtures — partial failure", () => {
  it("creates the persona identity inside the same transaction as its User row, so a failed User write rolls it back", async () => {
    seedLiveDemoSchool();
    users.push({
      id: "head-1",
      authId: "auth-head",
      email: HEAD_EMAIL,
      role: "SCHOOL_HEAD",
      schoolId: SCHOOL_ID,
      firstName: "",
      lastName: "",
      fullName: "[demo school 1]",
      isActive: true,
      mustChangePassword: true,
      profileCompleted: false,
      approvalStatus: null,
      approvedAt: null,
      approvedById: null,
      deletedAt: null,
    });
    const poolTimeout = new Error("P2024 pool timeout");
    prismaMock.user.create.mockRejectedValueOnce(poolTimeout);

    await expect(prepareTestLabFixtures(ADMIN_ID)).rejects.toBe(poolTimeout);

    expect(createUserMock).toHaveBeenCalledTimes(1);
    // The identity write shares the transaction client, so the database
    // rolls it back with the failed User.create (no compensating delete).
    const [input, db] = createUserMock.mock.calls[0] as [
      { email: string; role: string; password: { hash: string }; emailVerified: boolean },
      unknown,
    ];
    expect(db).toBe(prismaMock);
    expect(input.role).toBe("TEACHER");
    expect(input.emailVerified).toBe(true);
    // A generated credential, hashed — never a plaintext password.
    expect(input.password.hash).toMatch(/^hashed\(.+\)$/);
  });

  it("gives each persona its own generated credential", async () => {
    seedLiveDemoSchool();
    await prepareTestLabFixtures(ADMIN_ID);

    const inputs = createUserMock.mock.calls.map(
      (c) => c[0] as { email: string; password: { hash: string } }
    );
    expect(inputs).toHaveLength(18);
    expect(new Set(inputs.map((i) => i.email)).size).toBe(18);
    expect(new Set(inputs.map((i) => i.password.hash)).size).toBe(18);
  });
});

describe("prepareTestLabFixtures — accounts still signing up", () => {
  it("creates approved, active, unprofiled teachers, the volunteer flagged at sign-up", async () => {
    seedLiveDemoSchool();
    const result = await prepareTestLabFixtures(ADMIN_ID);

    const teacher = users.find((u) => u.id === result.unprofiledTeacherId)!;
    const volunteer = users.find((u) => u.id === result.unprofiledVolunteerId)!;
    for (const [account, persona] of [
      [teacher, "teacher-unprofiled"],
      [volunteer, "volunteer-unprofiled"],
    ] as const) {
      expect(account).toMatchObject({
        role: "TEACHER",
        email: testLabPersonaEmail(persona),
        isActive: true,
        approvalStatus: "APPROVED",
        profileCompleted: false,
      });
      // No profile row: the wizard must start from nothing.
      expect(profiles.some((p) => p.userId === account.id)).toBe(false);
    }
    expect(teacher.registeredAsAralVolunteer).toBe(false);
    expect(volunteer.registeredAsAralVolunteer).toBe(true);
  });

  it("puts a finished profile flag back to unfinished on the next Prepare", async () => {
    seedLiveDemoSchool();
    const first = await prepareTestLabFixtures(ADMIN_ID);
    const teacher = users.find((u) => u.id === first.unprofiledTeacherId)!;
    teacher.profileCompleted = true;

    const second = await prepareTestLabFixtures(ADMIN_ID);
    expect(second.unprofiledTeacherId).toBe(first.unprofiledTeacherId);
    expect(users.find((u) => u.id === first.unprofiledTeacherId)?.profileCompleted).toBe(false);
  });
});

describe("prepareTestLabFixtures — demo district admin", () => {
  it("creates a schoolless DISTRICT_ADMIN assigned to the demo district only, once", async () => {
    seedLiveDemoSchool();
    const first = await prepareTestLabFixtures(ADMIN_ID);

    const admin = users.find((u) => u.id === first.districtAdminId)!;
    expect(admin).toMatchObject({
      role: "DISTRICT_ADMIN",
      schoolId: null,
      email: testLabPersonaEmail("district"),
      fullName: "Carmela Ramos Aquino",
      isActive: true,
      mustChangePassword: false,
    });
    expect(assignments).toEqual([{ userId: admin.id, district: "[demo district]" }]);

    await prepareTestLabFixtures(ADMIN_ID);
    expect(users.filter((u) => u.role === "DISTRICT_ADMIN")).toHaveLength(1);
    expect(assignments).toHaveLength(1);
  });

  it("drops any other district from the demo admin, so its scope stays demo-only", async () => {
    seedLiveDemoSchool();
    const first = await prepareTestLabFixtures(ADMIN_ID);
    assignments.push({ userId: first.districtAdminId!, district: "Alabel 1" });

    const findFirst = await findTestLabFixtures();
    expect(findFirst.districtAdminId).toBeNull();

    await prepareTestLabFixtures(ADMIN_ID);
    expect(assignments).toEqual([{ userId: first.districtAdminId, district: "[demo district]" }]);
    expect((await findTestLabFixtures()).districtAdminId).toBe(first.districtAdminId);
  });
});

/**
 * The demo school is what orientation screenshots show, so its people carry
 * invented everyday names and it holds one teacher of each kind.
 */
describe("prepareTestLabFixtures — named people and teacher kinds", () => {
  it("names every learner and teacher, with no placeholder left", async () => {
    seedLiveDemoSchool();
    await prepareTestLabFixtures(ADMIN_ID);

    expect(learners.map((l) => l.fullName)).toContain("Juan Santos Dela Cruz");
    expect(users.map((u) => u.fullName)).toContain("Anna Lopez Meyer");
    for (const name of [...learners, ...users].map((r) => r.fullName)) {
      expect(name).not.toMatch(/Learner \d|Test Lab/);
    }
    expect(new Set(learners.map((l) => l.fullName)).size).toBe(learners.length);
  });

  it("creates one teacher of each kind", async () => {
    seedLiveDemoSchool();
    const result = await prepareTestLabFixtures(ADMIN_ID);

    const modeOf = (id: string | null) => profiles.find((p) => p.userId === id)?.advisoryMode;
    expect(modeOf(result.teacherId)).toBe("MULTI_GRADE");
    expect(modeOf(result.singleTeacherId)).toBe("DEFAULT");
    expect(modeOf(result.floatingTeacherId)).toBe("FLOATING");

    const volunteer = profiles.find((p) => p.userId === result.volunteerTeacherId);
    expect(volunteer).toMatchObject({
      designation: "Non-DepEd ARAL Volunteer",
      employmentType: "NON_DEPED",
    });

    const advises = (id: string | null) => sections.filter((s) => s.adviserId === id).length;
    expect(advises(result.teacherId)).toBe(2);
    expect(advises(result.singleTeacherId)).toBe(1);
    expect(advises(result.floatingTeacherId)).toBe(0);
    expect(advises(result.volunteerTeacherId)).toBe(0);

    // The two teachers without a section still reach learners, as ARAL tutors.
    for (const id of [result.floatingTeacherId, result.volunteerTeacherId]) {
      expect(learners.filter((l) => l.aralTeacherId === id).length).toBeGreaterThan(0);
    }
  });

  it("renames a tenant prepared by an earlier release instead of adding to it", async () => {
    seedLiveDemoSchool();
    const first = await prepareTestLabFixtures(ADMIN_ID);

    // Put the old placeholders back on the Kinder section and its teacher.
    const kinder = learners.filter((l) => l.sectionId === first.kinderSectionId);
    kinder.splice(3).forEach((extra) => learners.splice(learners.indexOf(extra), 1));
    kinder.forEach((l, i) => {
      l.firstName = "Kinder";
      l.lastName = `Learner ${i + 1}`;
      l.fullName = `Kinder Learner ${i + 1}`;
    });
    const teacher = users.find((u) => u.id === first.teacherId)!;
    Object.assign(teacher, { firstName: "Test Lab", lastName: "Teacher", fullName: "Test Lab Teacher" });
    const keptIds = kinder.map((l) => l.id);

    await prepareTestLabFixtures(ADMIN_ID);

    expect(teacher.fullName).toBe("Anna Lopez Meyer");
    const after = learners.filter((l) => l.sectionId === first.kinderSectionId);
    expect(after).toHaveLength(5);
    // The same three rows, renamed in order; nothing was deleted to make room.
    expect(keptIds.map((id) => learners.find((l) => l.id === id)?.fullName)).toEqual([
      "Juan Santos Dela Cruz",
      "Maria Angelica Rivera Santos",
      "Miguel Andres Reyes",
    ]);
  });
});

/**
 * One adviser per grade, Kinder to Grade 10 (owner 2026-12-01). Grade 2 is the
 * existing single-advisory teacher; every other grade gets its own DepEd
 * adviser with one section of five non-ARAL learners.
 */
describe("prepareTestLabFixtures — one adviser per grade", () => {
  const newGradeTeachers = GRADE_TEACHERS.filter((g) => g.grade !== "G2");

  it("creates each grade adviser advising the right section, with five learners", async () => {
    seedLiveDemoSchool();
    const result = await prepareTestLabFixtures(ADMIN_ID);

    expect(newGradeTeachers).toHaveLength(10);
    for (const entry of newGradeTeachers) {
      const adviser = users.find((u) => u.email === testLabPersonaEmail(entry.persona));
      expect(adviser, entry.persona).toMatchObject({
        role: "TEACHER",
        schoolId: SCHOOL_ID,
        isActive: true,
        approvalStatus: "APPROVED",
        profileCompleted: true,
        registeredAsAralVolunteer: false,
      });
      expect(result.gradeTeacherIds[entry.persona]).toBe(adviser!.id);
      expect(profiles.find((p) => p.userId === adviser!.id)).toMatchObject({
        advisoryMode: "DEFAULT",
        employmentType: "DEPED_PLANTILLA",
      });

      // Advises exactly one section: `sectionName` of its own grade.
      const advised = sections.filter((s) => s.adviserId === adviser!.id);
      expect(advised).toHaveLength(1);
      expect(advised[0].name).toBe(entry.sectionName);
      expect(grades.find((g) => g.id === advised[0].gradeLevelId)?.type).toBe(entry.grade);

      // Five learners there, rostered to the adviser, none in ARAL, each with a
      // reading profile the grade accepts.
      const roster = learners.filter((l) => l.sectionId === advised[0].id) as (LearnerRow & {
        filipinoReadingProfile: string;
        gender: string;
      })[];
      expect(roster).toHaveLength(5);
      for (const learner of roster) {
        expect(learner.teacherId).toBe(adviser!.id);
        expect(learner.isAralLearner).toBe(false);
        expect(learner.aralTeacherId).toBeNull();
        expect(isReadingValueAllowedForGrade(learner.filipinoReadingProfile, entry.grade)).toBe(true);
      }
      expect(new Set(roster.map((l) => l.gender)).size).toBe(2);
    }
    // Grade 2's adviser is the single-advisory teacher.
    expect(result.gradeTeacherIds["teacher-single"]).toBe(result.singleTeacherId);
  });

  it("leaves the multi-advisory and Grade 2 sections as they were", async () => {
    seedLiveDemoSchool();
    const result = await prepareTestLabFixtures(ADMIN_ID);

    expect(sections.find((s) => s.id === result.kinderSectionId)).toMatchObject({
      name: "A",
      adviserId: result.teacherId,
    });
    expect(sections.find((s) => s.id === result.g1SectionId)).toMatchObject({
      name: "A",
      adviserId: result.teacherId,
    });
    expect(learners.filter((l) => l.sectionId === result.g2SectionId)).toHaveLength(8);
    // `learnerIds` is still the multi-advisory teacher's roster only.
    expect(result.learnerIds).toHaveLength(10);
    expect(learners).toHaveLength(5 + 5 + 8 + 10 * 5);
    // Unique names across the whole demo school, learners and staff alike.
    expect(new Set(learners.map((l) => l.fullName)).size).toBe(learners.length);
    expect(new Set(users.map((u) => u.fullName)).size).toBe(users.length);
  });

  it("gives the Grade 1-A and Grade 2-A learners reading levels their grade accepts", async () => {
    seedLiveDemoSchool();
    const result = await prepareTestLabFixtures(ADMIN_ID);
    type Read = LearnerRow & { filipinoReadingProfile: string };
    const inSection = (sectionId: string | null) =>
      learners.filter((l) => l.sectionId === sectionId) as Read[];

    for (const l of inSection(result.g1SectionId)) {
      expect(isReadingValueAllowedForGrade(l.filipinoReadingProfile, "G1"), l.fullName).toBe(true);
    }
    for (const l of inSection(result.g2SectionId)) {
      expect(isReadingValueAllowedForGrade(l.filipinoReadingProfile, "G2"), l.fullName).toBe(true);
    }
  });

  it("corrects a Kinder-only level left by an earlier release, and keeps a valid level someone picked", async () => {
    seedLiveDemoSchool();
    const result = await prepareTestLabFixtures(ADMIN_ID);
    type Read = LearnerRow & { filipinoReadingProfile: string };
    const g1 = learners.filter((l) => l.sectionId === result.g1SectionId) as Read[];
    const stale = g1.find((l) => l.firstName === "Althea Mae")!;
    const picked = g1.find((l) => l.firstName === "Princess Joy")!;
    stale.filipinoReadingProfile = "LETTER_LEVEL";
    picked.filipinoReadingProfile = "INDEPENDENT_GRADE_READY";

    await prepareTestLabFixtures(ADMIN_ID);

    expect(stale.filipinoReadingProfile).toBe("FRUSTRATION_HIGH_EMERGENT");
    expect(picked.filipinoReadingProfile).toBe("INDEPENDENT_GRADE_READY");
  });

  it("creates no second adviser, section or learner on a second Prepare", async () => {
    seedLiveDemoSchool();
    const first = await prepareTestLabFixtures(ADMIN_ID);
    const counts = [users.length, sections.length, learners.length, enrollments.length];
    const advisoryCalls = setTeacherAdvisoryMock.mock.calls.length;

    const second = await prepareTestLabFixtures(ADMIN_ID);

    expect([users.length, sections.length, learners.length, enrollments.length]).toEqual(counts);
    expect(setTeacherAdvisoryMock).toHaveBeenCalledTimes(advisoryCalls);
    expect(second.gradeTeacherIds).toEqual(first.gradeTeacherIds);
  });

  it("puts the new advisers' ids and the total learner count in the audit row", async () => {
    seedLiveDemoSchool();
    const result = await prepareTestLabFixtures(ADMIN_ID);

    const { metadata } = writeAuditMock.mock.calls[0][0] as { metadata: Record<string, unknown> };
    for (const entry of newGradeTeachers) {
      expect(metadata[`gradeTeacherId:${entry.persona}`]).toBe(result.gradeTeacherIds[entry.persona]);
    }
    expect(metadata.learnerCount).toBe(learners.length);
  });
});

describe("findTestLabFixtures", () => {
  it("reports not prepared while a grade adviser is missing, so Prepare tops it up", async () => {
    seedLiveDemoSchool();
    await prepareTestLabFixtures(ADMIN_ID);
    const adviser = users.find((u) => u.email === testLabPersonaEmail("grade-7"))!;
    adviser.deletedAt = new Date();

    const before = await findTestLabFixtures();
    expect(before.prepared).toBe(false);
    expect(before.gradeTeacherIds["grade-7"]).toBeUndefined();
    expect(before.gradeTeacherIds["grade-8"]).toBeDefined();

    await prepareTestLabFixtures(ADMIN_ID);
    const after = await findTestLabFixtures();
    expect(after.prepared).toBe(true);
    expect(after.gradeTeacherIds["grade-7"]).toBeDefined();
    expect(after.gradeTeacherIds["grade-7"]).not.toBe(adviser.id);
  });

  it("reports the same grade teacher ids that Prepare returned", async () => {
    seedLiveDemoSchool();
    const prepared = await prepareTestLabFixtures(ADMIN_ID);
    expect((await findTestLabFixtures()).gradeTeacherIds).toEqual(prepared.gradeTeacherIds);
  });

  it("reports not prepared when there is no demo school", async () => {
    findDemoSchoolsMock.mockResolvedValue([]);
    const result = await findTestLabFixtures();
    expect(result.prepared).toBe(false);
    expect(result.schoolId).toBeNull();
  });

  it("reports prepared once prepareTestLabFixtures has run", async () => {
    seedLiveDemoSchool();
    await prepareTestLabFixtures(ADMIN_ID);

    const result = await findTestLabFixtures();
    expect(result.prepared).toBe(true);
    expect(result.schoolId).toBe(SCHOOL_ID);
    expect(result.teacherId).not.toBeNull();
    expect(result.learnerIds.length).toBeGreaterThan(0);
  });
});

describe("prepareTestLab action", () => {
  it("refuses a non-Super-Admin caller before any read", async () => {
    requireUserMock.mockImplementation(async () => {
      redirect("/school-head");
    });

    await expect(prepareTestLab()).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_REDIRECT"),
    });

    expect(findDemoSchoolsMock).not.toHaveBeenCalled();
    expect(writeAuditMock).not.toHaveBeenCalled();
  });

  it("asks for SUPER_ADMIN, then prepares fixtures and revalidates", async () => {
    seedLiveDemoSchool();
    requireUserMock.mockResolvedValue({ id: ADMIN_ID, role: "SUPER_ADMIN" });

    const result = await prepareTestLab();

    expect(requireUserMock).toHaveBeenCalledWith("SUPER_ADMIN");
    expect(result).toMatchObject({ ok: true });
    expect(revalidatePathMock).toHaveBeenCalledWith("/admin/test-lab");
  });
});

describe("TEST_LAB_PREPARE audit metadata", () => {
  it("carries only ids and counts — no email, name, or password", async () => {
    seedLiveDemoSchool();
    await prepareTestLabFixtures(ADMIN_ID);

    expect(writeAuditMock).toHaveBeenCalledTimes(1);
    const entry = writeAuditMock.mock.calls[0][0] as {
      action: string;
      metadata: Record<string, unknown>;
    };
    expect(entry.action).toBe("TEST_LAB_PREPARE");

    const serialized = JSON.stringify(entry.metadata);
    expect(serialized).not.toContain("@");
    expect(serialized.toLowerCase()).not.toContain("password");
    expect(serialized).not.toContain("Test Lab Teacher");
    expect(serialized).not.toContain("Test Lab Pending Teacher");

    // Only ids/counts — every value is a string (an id) or a number (a count).
    for (const value of Object.values(entry.metadata)) {
      expect(["string", "number"]).toContain(typeof value);
    }
  });
});
