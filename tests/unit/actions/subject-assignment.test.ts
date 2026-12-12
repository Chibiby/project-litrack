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
  section: { findFirst: vi.fn(), findMany: vi.fn() },
  schoolYear: { findFirst: vi.fn() },
  llcReport: { upsert: vi.fn(), findMany: vi.fn() },
  llcFeedback: { upsert: vi.fn(), findFirst: vi.fn() },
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

import { assignSubjectTeacher, saveLlcFeedback, saveLlcReport } from "@/lib/actions/subject-assignment";
import { countWords, isAssignableSubject, readLlcItems } from "@/lib/terms/llc";
import { llcCompetencyList } from "@/lib/terms/llc-competencies";
import { llcFeedbackFormSchema } from "@/lib/validators/llc.schema";

const subject = (name: string, type = "G4") => ({
  id: "subject-1",
  name,
  gradeLevelId: "grade-1",
  gradeLevel: { type },
});
// Grade 1 Filipino has a First Term list; percents follow it in order.
const LABELS = llcCompetencyList("Filipino", "G1", "FIRST")!.flatMap((g) => g.items.map((c) => c.label));
const report = {
  termSubjectId: "subject-1",
  sectionId: "section-1",
  term: "FIRST",
  items: LABELS.map((competency, i) => ({ competency, percent: i === 0 ? 35 : 0 })),
};
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
const feedback = { termSubjectId: "subject-1", term: "FIRST", hardest: words(12), practices: words(15) };

beforeEach(() => {
  vi.clearAllMocks();
  session.role = "SCHOOL_HEAD";
  db.termSubject.findFirst.mockResolvedValue(subject("English"));
  db.subjectAssignment.findUnique.mockResolvedValue(null);
  db.subjectAssignment.findFirst.mockResolvedValue({ id: "a1" });
  db.user.findFirst.mockResolvedValue({ id: "t1", teacherProfile: { designation: "Teacher" } });
  db.section.findFirst.mockResolvedValue({ id: "section-1" });
  db.section.findMany.mockResolvedValue([{ id: "section-1" }, { id: "section-2" }]);
  db.llcReport.findMany.mockResolvedValue([]);
  db.llcFeedback.findFirst.mockResolvedValue(null);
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
    db.termSubject.findFirst.mockResolvedValue(subject("Filipino", "G1"));
  });

  it("files one percent per listed competency, in list order", async () => {
    db.llcReport.findMany.mockResolvedValue([
      { sectionId: "section-1", items: report.items },
    ]);
    expect(await saveLlcReport({ ...report, items: [...report.items].reverse() })).toEqual({
      ok: true,
      sectionsLeft: 1,
      feedbackDone: false,
    });
    expect(db.subjectAssignment.findFirst.mock.calls[0][0].where).toEqual({
      termSubjectId: "subject-1",
      teacherId: "me",
      schoolId: "school-1",
    });
    const create = db.llcReport.upsert.mock.calls[0][0].create;
    expect(create).toMatchObject({ schoolId: "school-1", schoolYearId: "year-1", tested: null, submittedById: "me" });
    expect(create.items.map((i: { competency: string }) => i.competency)).toEqual(LABELS);
    expect(create.items[0].percent).toBe(35);
  });

  it.each([
    ["a missing competency", { items: report.items.slice(1) }],
    ["a competency not on the list", { items: [...report.items.slice(1), { competency: "Made up", percent: 0 }] }],
    ["a percent over 100", { items: report.items.map((i) => ({ ...i, percent: 101 })) }],
  ])("refuses %s", async (_name, change) => {
    expect((await saveLlcReport({ ...report, ...change })).ok).toBe(false);
    expect(db.llcReport.upsert).not.toHaveBeenCalled();
  });

  it.each([
    ["a teacher not assigned", () => db.subjectAssignment.findFirst.mockResolvedValue(null)],
    ["a section outside the grade", () => db.section.findFirst.mockResolvedValue(null)],
    ["a Super Admin", () => void (session.role = "SUPER_ADMIN")],
    ["a term with no list yet", () => db.termSubject.findFirst.mockResolvedValue(subject("English", "G1"))],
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

describe("saveLlcFeedback", () => {
  beforeEach(() => {
    session.role = "TEACHER";
    db.termSubject.findFirst.mockResolvedValue(subject("Filipino", "G1"));
  });

  it("refuses until every section has its report", async () => {
    db.llcReport.findMany.mockResolvedValue([{ sectionId: "section-1", items: report.items }]);
    expect((await saveLlcFeedback(feedback)).ok).toBe(false);
    expect(db.llcFeedback.upsert).not.toHaveBeenCalled();
  });

  it("does not count a report filed in the old learner-count format", async () => {
    db.llcReport.findMany.mockResolvedValue([
      { sectionId: "section-1", items: report.items },
      { sectionId: "section-2", items: [{ competency: "A", correct: 3, plan: "B" }] },
    ]);
    expect((await saveLlcFeedback(feedback)).ok).toBe(false);
  });

  it("saves once every section is in", async () => {
    db.llcReport.findMany.mockResolvedValue([
      { sectionId: "section-1", items: report.items },
      { sectionId: "section-2", items: report.items },
    ]);
    expect(await saveLlcFeedback(feedback)).toEqual({ ok: true });
    expect(db.llcFeedback.upsert.mock.calls[0][0].create).toMatchObject({
      schoolId: "school-1",
      schoolYearId: "year-1",
      termSubjectId: "subject-1",
      term: "FIRST",
      hardest: feedback.hardest,
      submittedById: "me",
    });
  });

  it.each([
    ["fewer than 10 words", { hardest: words(9) }],
    ["more than 100 words", { practices: words(101) }],
    ["an empty answer", { hardest: "   " }],
  ])("refuses %s", async (_name, change) => {
    expect((await saveLlcFeedback({ ...feedback, ...change })).ok).toBe(false);
    expect(db.llcFeedback.upsert).not.toHaveBeenCalled();
  });
});

describe("llcFeedbackFormSchema", () => {
  it("names the word count in the message", () => {
    const res = llcFeedbackFormSchema.safeParse({ hardest: words(4), practices: words(10) });
    expect(res.error?.issues[0].message).toBe("Write at least 10 words (now 4)");
  });

  it("accepts exactly 10 and exactly 100 words", () => {
    expect(llcFeedbackFormSchema.safeParse({ hardest: words(10), practices: words(100) }).success).toBe(true);
  });
});

it("countWords counts runs of non-space characters", () => {
  expect(countWords("  one two\n three  ")).toBe(3);
  expect(countWords("   ")).toBe(0);
});

it("readLlcItems reads percent reports only", () => {
  expect(readLlcItems([{ competency: "A", percent: 20 }])).toEqual([{ competency: "A", percent: 20 }]);
  expect(readLlcItems([{ competency: "A", correct: 1, plan: "B" }])).toBeNull();
  expect(readLlcItems([{ competency: "A", percent: 120 }])).toBeNull();
  expect(readLlcItems([])).toBeNull();
  expect(readLlcItems("x")).toBeNull();
});
