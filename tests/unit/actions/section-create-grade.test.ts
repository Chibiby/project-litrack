import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `createSection` switching its grade on (owner 2026-12-02): Grade and Section
 * lists every grade, a grade with no section is deactivated, and adding the
 * first section is how a grade comes back. A grade the school never created is
 * addressed by type and created; a deactivated one is restored together with
 * the sections deactivated in the same act.
 */

const HEAD_ID = "head-1";
const SCHOOL_ID = "school-1";

type GradeRow = { id: string; schoolId: string; type: string; deletedAt: Date | null };
type SectionRow = { id: string; gradeLevelId: string; name: string; deletedAt: Date | null };

let grades: GradeRow[];
let sections: SectionRow[];

function matchGrade(where: { id?: string; schoolId: string; type?: string; deletedAt?: null }) {
  return grades.find(
    (g) =>
      g.schoolId === where.schoolId &&
      (where.id === undefined || g.id === where.id) &&
      (where.type === undefined || g.type === where.type) &&
      (where.deletedAt === undefined || g.deletedAt === null)
  );
}

const tx = {
  section: {
    updateMany: vi.fn(async (args: { where: { gradeLevelId: string; deletedAt: Date } }) => {
      let count = 0;
      for (const s of sections) {
        if (
          s.gradeLevelId === args.where.gradeLevelId &&
          s.deletedAt?.getTime() === args.where.deletedAt.getTime()
        ) {
          s.deletedAt = null;
          count += 1;
        }
      }
      return { count };
    }),
  },
  gradeLevel: {
    update: vi.fn(async (args: { where: { id: string }; data: { deletedAt: null } }) => {
      const g = grades.find((row) => row.id === args.where.id);
      if (g) g.deletedAt = args.data.deletedAt;
      return {};
    }),
  },
};

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx),
    gradeLevel: {
      findFirst: async (args: { where: Parameters<typeof matchGrade>[0] }) => {
        const g = matchGrade(args.where);
        return g ? { ...g } : null;
      },
      create: async (args: { data: { schoolId: string; type: string } }) => {
        const row = { id: `grade-${args.data.type}`, deletedAt: null, ...args.data };
        grades.push(row);
        return { id: row.id, type: row.type };
      },
    },
    section: {
      findFirst: async () => null,
      create: async (args: { data: { gradeLevelId: string; name: string } }) => {
        const row = { id: `section-${sections.length + 1}`, deletedAt: null, ...args.data };
        sections.push(row);
        return row;
      },
    },
  },
}));

const requireSchoolUser = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireSchoolUser: (...args: unknown[]) => requireSchoolUser(...(args as [])),
}));

const writeAudit = vi.fn(async () => {});
vi.mock("@/lib/audit", () => ({
  writeAudit: (...args: unknown[]) => writeAudit(...(args as [])),
  AUDIT_ACTIONS: {
    SECTION_CREATE: "SECTION_CREATE",
    GRADE_LEVEL_CREATE: "GRADE_LEVEL_CREATE",
    GRADE_LEVEL_RESTORE: "GRADE_LEVEL_RESTORE",
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const revalidateSchoolsList = vi.fn();
vi.mock("@/lib/cache/revalidate", () => ({
  revalidateSchoolsList: (...args: unknown[]) => revalidateSchoolsList(...(args as [])),
  revalidateSchoolDashboard: vi.fn(),
  revalidateSchoolHeadTeachers: vi.fn(),
  revalidateSchoolTeachers: vi.fn(),
  revalidateTeacherCaches: vi.fn(),
}));

const { createSection } = await import("@/lib/actions/section");

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
  grades = [];
  sections = [];
  requireSchoolUser.mockResolvedValue({ id: HEAD_ID, schoolId: SCHOOL_ID, profileCompleted: true });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("createSection — switches its grade on", () => {
  it("creates a grade the school never had, addressed by type", async () => {
    const result = await createSection(form({ gradeType: "G11", name: "Rizal" }));
    expect(result).toEqual({ ok: true });
    expect(grades).toEqual([
      expect.objectContaining({ type: "G11", schoolId: SCHOOL_ID, deletedAt: null }),
    ]);
    expect(sections).toEqual([
      expect.objectContaining({ gradeLevelId: "grade-G11", name: "Rizal" }),
    ]);
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "GRADE_LEVEL_CREATE" })
    );
    expect(revalidateSchoolsList).toHaveBeenCalled();
  });

  it("restores a deactivated grade with the sections deactivated alongside it", async () => {
    const archivedAt = new Date("2026-11-01T00:00:00Z");
    grades = [{ id: "g12", schoolId: SCHOOL_ID, type: "G12", deletedAt: archivedAt }];
    sections = [
      { id: "s-with", gradeLevelId: "g12", name: "A", deletedAt: new Date(archivedAt) },
      { id: "s-earlier", gradeLevelId: "g12", name: "B", deletedAt: new Date("2026-10-01T00:00:00Z") },
    ];

    const result = await createSection(form({ gradeLevelId: "g12", name: "C" }));
    expect(result).toEqual({ ok: true });
    expect(grades[0]?.deletedAt).toBeNull();
    expect(sections.find((s) => s.id === "s-with")?.deletedAt).toBeNull();
    // Removed before the grade went off: stays removed.
    expect(sections.find((s) => s.id === "s-earlier")?.deletedAt).not.toBeNull();
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "GRADE_LEVEL_RESTORE", resourceId: "g12" })
    );
  });

  it("changes nothing when the name is empty", async () => {
    const result = await createSection(form({ gradeType: "G11", name: "" }));
    expect(result).toMatchObject({ ok: false });
    expect(grades).toEqual([]);
    expect(writeAudit).not.toHaveBeenCalled();
  });

  it("does not reach another school's grade by id", async () => {
    grades = [{ id: "g-other", schoolId: "school-2", type: "G11", deletedAt: new Date() }];
    const result = await createSection(form({ gradeLevelId: "g-other", name: "A" }));
    expect(result).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(grades[0]?.deletedAt).not.toBeNull();
  });

  it("rejects a type that is not a creatable grade", async () => {
    const result = await createSection(form({ gradeType: "NOT_A_GRADE", name: "A" }));
    expect(result).toMatchObject({ ok: false });
    expect(grades).toEqual([]);
  });
});
