import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/ui/undo-toast", async () => (await import("../helpers/undo-window")).undoToastMock);
import { endUndoWindow, pressUndo, resetUndoWindow, undoScheduled } from "../helpers/undo-window";

const approveTeacher = vi.fn();
vi.mock("@/lib/actions/school-head", () => ({
  approveTeacher: (fd: FormData) => approveTeacher(fd),
  rejectTeacher: vi.fn(async () => ({ ok: true })),
}));

const { TeachersPendingTable } = await import("@/components/teachers-pending-table");

const ROWS = [
  { id: "teacher-1", fullName: "Ana Dela Cruz", email: "ana@example.test", requestedAt: "2026-06-01T00:00:00.000Z" },
];

beforeEach(() => {
  vi.clearAllMocks();
  resetUndoWindow();
});
afterEach(cleanup);

/** Approve has a 5-second Undo instead of a dialog (owner 2026-12-01). */
function clickApprove() {
  render(<TeachersPendingTable rows={ROWS} />);
  const list = screen.getByRole("list", { name: "Pending requests" });
  fireEvent.click(within(list).getByRole("button", { name: "Approve" }));
}

describe("TeachersPendingTable approve with undo", () => {
  it("names the person and states the consequence, and calls the server only after the window", async () => {
    clickApprove();
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(undoScheduled[0].message).toContain("Ana Dela Cruz");
    expect(undoScheduled[0].description).toContain("ana@example.test");
    expect(undoScheduled[0].description).toContain("see this school's learners");
    expect(approveTeacher).not.toHaveBeenCalled();
    await endUndoWindow();
    expect(approveTeacher).toHaveBeenCalledTimes(1);
  });

  it("Undo keeps the request and never calls the server", () => {
    clickApprove();
    pressUndo();
    expect(approveTeacher).not.toHaveBeenCalled();
    expect(screen.getAllByText("Ana Dela Cruz").length).toBeGreaterThan(0);
  });

  it("keeps the row when the server fails", async () => {
    approveTeacher.mockResolvedValue({
      ok: false,
      code: "UNKNOWN",
      error: "Could not approve.",
    });
    clickApprove();
    await endUndoWindow();
    await vi.waitFor(() => expect(approveTeacher).toHaveBeenCalledTimes(1));
    expect(screen.getAllByText("Ana Dela Cruz").length).toBeGreaterThan(0);
  });

  it("removes the row only after the server approves", async () => {
    approveTeacher.mockResolvedValue({ ok: true });
    clickApprove();
    await endUndoWindow();
    await vi.waitFor(() => expect(screen.queryAllByText("Ana Dela Cruz")).toHaveLength(0));
  });

  it("moves focus to the next row's Approve button and announces the result", async () => {
    approveTeacher.mockResolvedValue({ ok: true });
    const rows = [
      ...ROWS,
      { id: "teacher-2", fullName: "Ben Reyes", email: "ben@example.test", requestedAt: "2026-06-02T00:00:00.000Z" },
    ];
    render(<TeachersPendingTable rows={rows} />);
    const list = screen.getByRole("list", { name: "Pending requests" });
    fireEvent.click(within(list).getAllByRole("button", { name: "Approve" })[0]);
    await endUndoWindow();
    await vi.waitFor(() => expect(screen.queryAllByText("Ana Dela Cruz")).toHaveLength(0));
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute("data-approve-for")).toBe("teacher-2")
    );
    expect(screen.getByRole("status").textContent).toBe("Ana Dela Cruz approved");
  });

  it("moves focus to the list heading when no rows remain", async () => {
    approveTeacher.mockResolvedValue({ ok: true });
    clickApprove();
    await endUndoWindow();
    await vi.waitFor(() => expect(screen.queryAllByText("Ana Dela Cruz")).toHaveLength(0));
    const heading = screen.getByRole("heading", { name: /Pending requests/ });
    await vi.waitFor(() => expect(document.activeElement).toBe(heading));
    expect(heading.getAttribute("tabindex")).toBe("-1");
  });
});
