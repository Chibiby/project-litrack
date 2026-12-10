import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * A School Head may remove any learner of their own school, including one with
 * no teacher. A teacher still reaches only their own, and another school's
 * learner reads as missing.
 */

const SCHOOL_ID = "school-1";
const LEARNER_ID = "11111111-1111-4111-8111-111111111111";

let role: string;
let learnerSchool: string;
const update = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    learner: {
      findFirst: async () => ({
        id: LEARNER_ID,
        schoolId: learnerSchool,
        teacherId: null,
        aralTeacherId: null,
        gradeLevelId: "grade-1",
        isAralLearner: false,
        archivedAt: null,
      }),
    },
    $transaction: (run: (tx: unknown) => unknown) =>
      run({ learner: { update }, enrollment: { findFirst: async () => null } }),
  },
}));
vi.mock("@/lib/auth/session", () => ({
  requireSchoolUser: async () => ({ id: "user-1", schoolId: SCHOOL_ID, role }),
}));
vi.mock("@/lib/school-year/gate", () => ({ assertSchoolYearOpen: vi.fn() }));
vi.mock("@/lib/audit", () => ({ writeAudit: vi.fn(), writeAuditMany: vi.fn(), AUDIT_ACTIONS: {} }));
vi.mock("@/lib/errors/report", () => ({ reportError: vi.fn(() => "E-TEST") }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("@/lib/cache/revalidate", () => ({ revalidateLearnerScoped: vi.fn() }));
vi.mock("@/lib/notifications", () => ({ notifyAralAssigned: vi.fn() }));

const { archiveLearner } = await import("@/lib/actions/learner");

function form() {
  const fd = new FormData();
  fd.set("id", LEARNER_ID);
  fd.set("removalReason", "DUPLICATE");
  return fd;
}

beforeEach(() => {
  role = "SCHOOL_HEAD";
  learnerSchool = SCHOOL_ID;
  update.mockReset();
});

describe("archiveLearner — School Head", () => {
  it("removes a learner who has no teacher", async () => {
    expect(await archiveLearner(form())).toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: LEARNER_ID },
        data: expect.objectContaining({ archivedAt: expect.any(Date), removalReason: "DUPLICATE" }),
      })
    );
  });

  it.each([
    ["a learner of another school", () => (learnerSchool = "school-2")],
    ["a teacher who does not handle the learner", () => (role = "TEACHER")],
    ["a Super Admin", () => (role = "SUPER_ADMIN")],
  ])("refuses %s as not found", async (_name, arrange) => {
    arrange();
    expect(await archiveLearner(form())).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(update).not.toHaveBeenCalled();
  });
});
