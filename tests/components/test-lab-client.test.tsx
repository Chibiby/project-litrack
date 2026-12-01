import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TestLabChecklistItem } from "@/lib/test-lab/checklist";
import type { TestLabPageData } from "@/components/admin/test-lab";

/** The Checklist block, below the persona list (which also names "School Head"). */
const checklistSection = () => screen.getByRole("heading", { name: "Checklist" }).parentElement as HTMLElement;

/**
 * `/admin/test-lab`'s client component: proves the "not prepared" state
 * shows Prepare rather than the checklist, a prepared state renders the
 * checklist grouped by role, and a `localStorage` failure never crashes the
 * page — the checklist ticks are best-effort only.
 *
 * This repo has no @testing-library/jest-dom — native DOM assertions only.
 */

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const prepareTestLab = vi.fn(async () => ({ ok: true, fixtures: {} }));
const resetDemoData = vi.fn(async () => ({ ok: true, data: { count: 1, initialPassword: "123456" } }));
const startDemoSession = vi.fn(async () => ({ ok: true, data: { expiresAt: Date.now() + 1000 } }));
const endDemoSession = vi.fn(async () => ({ ok: true }));
vi.mock("@/lib/actions/demo", () => ({
  startDemoSession: (...args: unknown[]) => startDemoSession(...(args as [])),
  endDemoSession: (...args: unknown[]) => endDemoSession(...(args as [])),
  prepareTestLab: (...args: unknown[]) => prepareTestLab(...(args as [])),
  resetDemoData: (...args: unknown[]) => resetDemoData(...(args as [])),
}));

const startTestLabSession = vi.fn(async (_fd?: FormData) => ({ ok: true }));
const impersonateUser = vi.fn(async (_fd?: FormData) => ({ ok: true }));
vi.mock("@/lib/actions/accounts", () => ({
  startTestLabSession: (...args: unknown[]) => startTestLabSession(...(args as [])),
  impersonateUser: (...args: unknown[]) => impersonateUser(...(args as [])),
}));

const toastFn = vi.fn() as unknown as typeof import("sonner").toast & {
  success: ReturnType<typeof vi.fn>;
  error: ReturnType<typeof vi.fn>;
};
toastFn.success = vi.fn();
toastFn.error = vi.fn();
vi.mock("sonner", () => ({ toast: toastFn }));

const { TestLabClient } = await import("@/components/admin/test-lab");

const CHECKLIST: TestLabChecklistItem[] = [
  { id: "sh-dashboard", role: "SCHOOL_HEAD", group: "Dashboard", label: "Dashboard", href: "/school-head" },
  { id: "t-dashboard", role: "TEACHER", group: "Dashboard", label: "Dashboard", href: "/teacher" },
];

function baseData(overrides: Partial<TestLabPageData["status"]> = {}): TestLabPageData {
  return {
    status: {
      demoSchoolExists: true,
      prepared: false,
      demoSessionExpiresAt: null,
      ...overrides,
    },
    checklist: [],
    districtAdmins: [],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe("TestLabClient", () => {
  it("shows Prepare test data when fixtures are not ready", () => {
    render(<TestLabClient data={baseData()} />);

    expect(screen.getByRole("button", { name: "Prepare test data" })).toBeTruthy();
    expect(screen.queryByText("Dashboard")).toBeNull();
  });

  it("renders the checklist, grouped by role, once prepared", () => {
    const data: TestLabPageData = {
      status: { demoSchoolExists: true, prepared: true, demoSessionExpiresAt: null },
      checklist: CHECKLIST,
      districtAdmins: [],
    };
    render(<TestLabClient data={data} />);

    expect(screen.queryByRole("button", { name: "Prepare test data" })).toBeNull();
    expect(within(checklistSection()).getByText("School Head")).toBeTruthy();
    expect(within(checklistSection()).getByText("Teacher")).toBeTruthy();
    expect(screen.getAllByText("/school-head")).toHaveLength(1);
    expect(screen.getAllByText("/teacher")).toHaveLength(1);
    expect(screen.getByText("0 of 2 checked")).toBeTruthy();
    for (const name of [
      "Open as Pending Teacher",
      "Open as Approved Teacher, profiling not done",
      "Open as ARAL Volunteer, profiling not done",
      "Open as Non-DepEd ARAL Volunteer",
      "Open as Demo District Admin",
    ]) {
      expect(screen.getByRole("button", { name })).toBeTruthy();
    }
  });

  describe("Grade advisers", () => {
    const prepared = (): TestLabPageData => ({
      status: { demoSchoolExists: true, prepared: true, demoSessionExpiresAt: null },
      checklist: [],
      districtAdmins: [],
    });

    it("offers one adviser button for every grade, Kinder to Grade 10", () => {
      render(<TestLabClient data={prepared()} />);

      for (const grade of ["Kinder", ...Array.from({ length: 10 }, (_, i) => `Grade ${i + 1}`)]) {
        expect(screen.getByRole("button", { name: `Open as ${grade} Adviser` })).toBeTruthy();
      }
      expect(screen.getByText("Advises Kinder-C. 5 learners.")).toBeTruthy();
      expect(screen.getByText("Single-advisory teacher. Advises Grade 2-A. 8 learners.")).toBeTruthy();
    });

    it("starts the grade-5 persona for the Grade 5 Adviser", async () => {
      render(<TestLabClient data={prepared()} />);

      fireEvent.click(screen.getByRole("button", { name: "Open as Grade 5 Adviser" }));

      await waitFor(() => expect(startTestLabSession).toHaveBeenCalledTimes(1));
      expect((startTestLabSession.mock.calls[0][0] as FormData).get("persona")).toBe("grade-5");
    });

    it("starts the single-advisory teacher for the Grade 2 Adviser", async () => {
      render(<TestLabClient data={prepared()} />);

      fireEvent.click(screen.getByRole("button", { name: "Open as Grade 2 Adviser" }));

      await waitFor(() => expect(startTestLabSession).toHaveBeenCalledTimes(1));
      expect((startTestLabSession.mock.calls[0][0] as FormData).get("persona")).toBe("teacher-single");
    });
  });

  it("links to demo settings when no demo school exists yet", () => {
    render(<TestLabClient data={baseData({ demoSchoolExists: false })} />);

    const link = screen.getByRole("link", { name: "Create demo data" });
    expect(link.getAttribute("href")).toBe("/admin/settings/demo");
    expect(screen.queryByRole("button", { name: "Reset test data" })).toBeNull();
  });

  describe("Open as District Admin", () => {
    const DAS = [
      { id: "da-a", label: "ana.reyes", districts: ["Glan 1"] },
      { id: "da-f", label: "ferdinand.simon", districts: ["Alabel 1", "Alabel 2"] },
    ];

    it("is offered even before demo test data is prepared, labelled as real district data", () => {
      render(<TestLabClient data={{ ...baseData(), districtAdmins: DAS }} />);

      expect(screen.getByRole("button", { name: "Open as District Admin" })).toBeTruthy();
      expect(screen.getByText("Real district data")).toBeTruthy();
      expect(screen.getByRole("option", { name: "ferdinand.simon (Alabel 1, Alabel 2)" })).toBeTruthy();
    });

    it("opens the first district admin through impersonateUser, never startTestLabSession", async () => {
      render(<TestLabClient data={{ ...baseData(), districtAdmins: DAS }} />);

      fireEvent.click(screen.getByRole("button", { name: "Open as District Admin" }));

      await waitFor(() => expect(impersonateUser).toHaveBeenCalledTimes(1));
      const fd = impersonateUser.mock.calls[0][0] as FormData;
      expect(fd.get("userId")).toBe("da-a");
      // "Return to admin" comes back to Test Lab, not the accounts console.
      expect(fd.get("returnTo")).toBe("test-lab");
      expect(startTestLabSession).not.toHaveBeenCalled();
    });

    it("opens the district admin picked in the select", async () => {
      render(<TestLabClient data={{ ...baseData(), districtAdmins: DAS }} />);

      fireEvent.change(screen.getByLabelText("District admin"), { target: { value: "da-f" } });
      fireEvent.click(screen.getByRole("button", { name: "Open as District Admin" }));

      await waitFor(() => expect(impersonateUser).toHaveBeenCalledTimes(1));
      expect((impersonateUser.mock.calls[0][0] as FormData).get("userId")).toBe("da-f");
    });

    it("shows no button when there is no active district admin", () => {
      render(<TestLabClient data={baseData()} />);

      expect(screen.queryByRole("button", { name: "Open as District Admin" })).toBeNull();
      expect(screen.getByText("No active district admin accounts.")).toBeTruthy();
    });
  });

  it("does not crash when localStorage throws", () => {
    const original = window.localStorage.getItem;
    window.localStorage.getItem = () => {
      throw new Error("blocked");
    };

    const data: TestLabPageData = {
      status: { demoSchoolExists: true, prepared: true, demoSessionExpiresAt: null },
      checklist: CHECKLIST,
      districtAdmins: [],
    };
    expect(() => render(<TestLabClient data={data} />)).not.toThrow();
    expect(within(checklistSection()).getByText("School Head")).toBeTruthy();

    window.localStorage.getItem = original;
  });
});
