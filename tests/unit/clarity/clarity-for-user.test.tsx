import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ readImpersonation: vi.fn(), readTestLabSession: vi.fn() }));
vi.mock("@/lib/auth/impersonation-session", () => ({ readImpersonation: mocks.readImpersonation }));
vi.mock("@/lib/auth/test-lab", () => ({ readTestLabSession: mocks.readTestLabSession }));
vi.mock("@/components/clarity/clarity-recorder", () => ({ ClarityRecorder: () => null }));

import { ClarityForUser } from "@/components/clarity/clarity-for-user";
import { testLabPersonaEmail } from "@/lib/test-lab/personas";

const user = { id: "u1", role: "TEACHER", adminTier: null, schoolId: "s1", email: "a@b.c" } as const;
type User = Parameters<typeof ClarityForUser>[0]["user"];
const props = async (over: Partial<User> = {}) =>
  ((await ClarityForUser({ user: { ...user, ...over } })) as { props: unknown } | null)?.props ?? null;

beforeEach(() => {
  mocks.readImpersonation.mockResolvedValue(null);
  mocks.readTestLabSession.mockResolvedValue(false);
});

describe("ClarityForUser", () => {
  it.each([
    [{ role: "TEACHER" }, "teacher"],
    [{ role: "SCHOOL_HEAD" }, "school-head"],
    [{ role: "DISTRICT_ADMIN", schoolId: null }, "district-admin"],
    [{ role: "SUPER_ADMIN", adminTier: "DIVISION", schoolId: null }, "division-admin"],
    [{ role: "SUPER_ADMIN", adminTier: "DEVELOPER", schoolId: null }, "developer-admin"],
  ] as [Partial<User>, string][])("tags %o as %s and passes nothing else about the person", async (over, role) => {
    expect(await props(over)).toEqual({ role, testLab: false });
  });

  it("records nothing while an admin impersonates a real account", async () => {
    mocks.readImpersonation.mockResolvedValue({ targetUserId: "u1" });
    expect(await props()).toBeNull();
    expect(await props({ role: "DISTRICT_ADMIN", schoolId: null })).toBeNull();
  });

  it("marks proven demo sessions as Test Lab", async () => {
    mocks.readImpersonation.mockResolvedValue({ targetUserId: "u1" });
    mocks.readTestLabSession.mockResolvedValue(true);
    expect(await props()).toEqual({ role: "teacher", testLab: true });
    mocks.readTestLabSession.mockResolvedValue(false);
    expect(await props({ role: "DISTRICT_ADMIN", schoolId: null, email: testLabPersonaEmail("district") })).toEqual({
      role: "district-admin",
      testLab: true,
    });
  });
});
