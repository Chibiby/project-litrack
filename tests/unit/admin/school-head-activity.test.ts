import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";

/**
 * The School Heads stat group's figures: what each count selects, and how the
 * four "Last sign-in" slices are derived so they add up to the active total.
 */

vi.mock("@/lib/demo/session", () => ({ isDemoVisible: async () => false }));
vi.mock("@/lib/cache/unstable", () => ({ cachedQuery: (fn: () => unknown) => fn() }));

const count = vi.fn<(args: { where: Prisma.UserWhereInput }) => Promise<number>>();
vi.mock("@/lib/prisma", () => ({ prisma: { user: { count: (args: never) => count(args) } } }));

const { getSchoolHeadActivity } = await import("@/lib/admin/management");

/** The where clause each count adds on top of the active-heads scope. */
function extra(where: Prisma.UserWhereInput): Prisma.UserWhereInput | null {
  const and = (where as { AND?: Prisma.UserWhereInput[] }).AND ?? [];
  // The bare scope is { AND: [peopleBase, { isActive: true }] }.
  if ((and[1] as { isActive?: unknown })?.isActive === true) return null;
  return and[1] ?? null;
}

const NOW = new Date("2026-11-27T12:00:00Z");

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  count.mockReset();
  count.mockImplementation(async ({ where }) => {
    const e = extra(where);
    if (!e) return 100; // active School Heads
    const login = (e as { lastLoginAt?: unknown }).lastLoginAt;
    if (login === null) return 10;
    if (login && typeof login === "object" && "gte" in login) {
      const days = (NOW.getTime() - (login.gte as Date).getTime()) / 86_400_000;
      return days === 7 ? 40 : 70;
    }
    if ("passwordVaultCipher" in e) return 55;
    if ("school" in e) return 12;
    if ("profileCompleted" in e) return 8;
    return -1;
  });
});

describe("getSchoolHeadActivity", () => {
  it("counts active School Heads only", async () => {
    await getSchoolHeadActivity();
    const scope = count.mock.calls[0][0].where as { AND: Prisma.UserWhereInput[] };
    expect(scope.AND[1]).toEqual({ isActive: true });
  });

  it("splits last sign-in into four slices that add up to the active total", async () => {
    const a = await getSchoolHeadActivity();
    expect(a.active).toBe(100);
    expect(a.signedInThisMonth).toBe(70);
    expect(a.lastSignIn).toEqual({ within7Days: 40, days8To30: 30, over30Days: 20, never: 10 });
    const { within7Days, days8To30, over30Days, never } = a.lastSignIn;
    expect(within7Days + days8To30 + over30Days + never).toBe(a.active);
  });

  it("counts a changed password only when the head typed their own (not the School ID)", async () => {
    const a = await getSchoolHeadActivity();
    expect(a.ownPassword).toBe(55);
    const call = count.mock.calls.find(([args]) => extra(args.where) && "passwordVaultCipher" in extra(args.where)!);
    expect(extra(call![0].where)).toEqual({ passwordIsSchoolId: false, passwordVaultCipher: { not: null } });
  });

  it("treats waiting approvals, waiting transfer requests or no active school year as a pending task", async () => {
    const a = await getSchoolHeadActivity();
    expect(a.withPendingTask).toBe(12);
    const call = count.mock.calls.find(([args]) => extra(args.where) && "school" in extra(args.where)!);
    expect(extra(call![0].where)).toEqual({
      school: {
        OR: [
          { users: { some: { role: "TEACHER", deletedAt: null, approvalStatus: "PENDING" } } },
          { sectionTransferRequests: { some: { status: "PENDING" } } },
          { schoolYears: { none: { isActive: true } } },
        ],
      },
    });
  });

  it("counts School Heads who have not finished profiling", async () => {
    expect((await getSchoolHeadActivity()).profileNotDone).toBe(8);
  });
});
