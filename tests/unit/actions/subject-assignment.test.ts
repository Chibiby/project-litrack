import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Subject Assignment and the LLC report: who may be assigned, what is locked,
 * and that only the assigned teacher, in their own school, may file a report.
 */
const db = vi.hoisted(() => ({
  termSubject: { findFirst: vi.fn() },
  subjectAssignment: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    deleteMany: vi.fn(),
    upsert: vi.fn(),
  },
  user: { findFirst: vi.fn() },
  section: { findFirst: vi.fn() },
  schoolYear: { findFirst: vi.fn() },
  llcReport: { upsert: vi.fn() },
}));
const session = vi.hoisted(() => ({ role: "SCHOOL_HEAD" }));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth/session", () => ({
  requireSchoolUser: vi.fn(async () => ({ id: "me", schoolId: "school-1", role: session.role })),
}));
vi.mock("@/lib/school-year/gate", () => ({ assertSchoolYearOpen: vi.fn() }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn() }));
vi.mock("@/lib/date-keys", async (original) => ({
  ...(await original<typeof import("@/lib/date-keys")>()),
  schoolToday: () => new Date(2026, 8, 15),
}));

import { assignSubjectTeacher, saveLlcReport } from "@/lib/actions/subject-assignment";
import { isAssignableSubject, readLlcItems } from "@/lib/terms/llc";
import { llcFormSchema } from "@/lib/validators/llc.schema";

const subject = (name: string, type = "G4") => ({
  id: "subject-1",
  name,
  gradeLevelId: "grade-1",
  gradeLevel: { type },
});
const report = {
  termSubjectId: "subject-1",
  sectionId: "section-1",
  term: "FIRST",
  tested: "30",
  items: [{ competency: "Main idea", correct: "9", plan: "Reteach" }],
};

beforeEach(() => {
  vi.clearAllMocks();
  session.role = "SCHOOL_HEAD";
  db.termSubject.findFirst.mockResolvedValue(subject("English"));
  db.subjectAssignment.findUnique.mockResolvedValue(null);
  db.subjectAssignment.findFirst.mockResolvedValue({ id: "a1" });
  db.user.findFirst.mockResolvedValue({ id: "t1", teacherProfile: { designation: "Teacher" } });
  db.section.findFirst.mockResolvedValue({ id: "section-1" });
  db.schoolYear.findFirst.mockResolvedValue({
    id: "year-1",
    startDate: new Date("2026-08-01"),
    termWindowOverrides: [],
  });
});

describe("isAssignableSubject", () => {
  it("opens only English and Filipino, outside Kindergarten", () => {
    expect(isAssignableSubject("G4", " ENGLISH ")).toBe(true);
    expect(isAssignableSubject("G12", "Filipino")).toBe(true);
    expect(isAssignableSubject("G4", "Mathematics")).toBe(false);
    expect(isAssignableSubject("KINDER", "English")).toBe(false);
  });
});

describe("assignSubjectTeacher", () => {
  const assign = (teacherId: string | null) =>
    assignSubjectTeacher({ termSubjectId: "subject-1", teacherId });

  it("saves one teacher for the subject, in the caller's school", async () => {
    expect(await assign("t1")).toEqual({ ok: true });
    expect(db.termSubject.findFirst.mock.calls[0][0].where.schoolId).toBe("school-1");
    expect(db.user.findFirst.mock.calls[0][0].where.schoolId).toBe("school-1");
    expect(db.subjectAssignment.upsert).toHaveBeenCalledWith({
      where: { termSubjectId: "subject-1" },
      create: { schoolId: "school-1", termSubjectId: "subject-1", teacherId: "t1" },
      update: { teacherId: "t1" },
    });
  });

  it("clears the assignment", async () => {
    expect(await assign(null)).toEqual({ ok: true });
    expect(db.subjectAssignment.deleteMany).toHaveBeenCalledWith({
      where: { termSubjectId: "subject-1", schoolId: "school-1" },
    });
  });

  it.each([
    ["a locked subject", () => db.termSubject.findFirst.mockResolvedValue(subject("Mathematics"))],
    ["Kindergarten", () => db.termSubject.findFirst.mockResolvedValue(subject("English", "KINDER"))],
    ["another school's subject", () => db.termSubject.findFirst.mockResolvedValue(null)],
    ["another school's teacher", () => db.user.findFirst.mockResolvedValue(null)],
    [
      "an ARAL volunteer",
      () =>
        db.user.findFirst.mockResolvedValue({
          id: "t1",
          teacherProfile: { designation: "Non-DepEd ARAL Volunteer" },
        }),
    ],
  ])("refuses %s", async (_name, arrange) => {
    arrange();
    expect((await assign("t1")).ok).toBe(false);
    expect(db.subjectAssignment.upsert).not.toHaveBeenCalled();
  });
});

describe("saveLlcReport", () => {
  beforeEach(() => {
    session.role = "TEACHER";
  });

  it("files the report with numbers, not strings", async () => {
    expect(await saveLlcReport(report)).toEqual({ ok: true });
    expect(db.subjectAssignment.findFirst.mock.calls[0][0].where).toEqual({
      termSubjectId: "subject-1",
      teacherId: "me",
      schoolId: "school-1",
    });
    expect(db.llcReport.upsert.mock.calls[0][0].create).toMatchObject({
      schoolId: "school-1",
      schoolYearId: "year-1",
      tested: 30,
      items: [{ competency: "Main idea", correct: 9, plan: "Reteach" }],
      submittedById: "me",
    });
  });

  it.each([
    ["a teacher not assigned", () => db.subjectAssignment.findFirst.mockResolvedValue(null)],
    ["a section outside the grade", () => db.section.findFirst.mockResolvedValue(null)],
    ["a Super Admin", () => void (session.role = "SUPER_ADMIN")],
  ])("refuses %s", async (_name, arrange) => {
    arrange();
    expect((await saveLlcReport(report)).ok).toBe(false);
    expect(db.llcReport.upsert).not.toHaveBeenCalled();
  });

  it("refuses a term that has not started", async () => {
    expect((await saveLlcReport({ ...report, term: "THIRD" })).ok).toBe(false);
    expect(db.llcReport.upsert).not.toHaveBeenCalled();
  });
});

describe("llcFormSchema", () => {
  it("refuses more learners than were tested", () => {
    const res = llcFormSchema.safeParse({ ...report, tested: "5" });
    expect(res.success).toBe(false);
    expect(res.error?.issues[0].path).toEqual(["items", 0, "correct"]);
  });

  it("treats an empty number as missing, not zero", () => {
    const res = llcFormSchema.safeParse({
      ...report,
      items: [{ ...report.items[0], correct: "" }],
    });
    expect(res.error?.issues[0].message).toBe("Enter how many learners got it");
  });
});

it("readLlcItems drops malformed stored rows", () => {
  expect(readLlcItems([{ competency: "A", correct: 1, plan: "B" }, null, { plan: 3 }])).toEqual([
    { competency: "A", correct: 1, plan: "B" },
  ]);
  expect(readLlcItems("x")).toEqual([]);
});
