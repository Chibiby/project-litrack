import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
const saveLlcReport = vi.fn(async (..._args: unknown[]) => ({ ok: true as const }));
vi.mock("@/lib/actions/subject-assignment", () => ({ saveLlcReport: (...a: unknown[]) => saveLlcReport(...a) }));

const { LlcReportsClient } = await import("@/components/terms/llc-reports-client");
type Subjects = Parameters<typeof LlcReportsClient>[0]["subjects"];

const section = { id: "sec-1", name: "Sampaguita", learnerCount: 30 };
const subjects: Subjects = [
  { id: "eng", name: "English", gradeType: "G2", gradeLabel: "Grade 2", sections: [section], reports: {} },
  { id: "fil", name: "Filipino", gradeType: "G1", gradeLabel: "Grade 1", sections: [section], reports: {} },
];
const terms = [
  { term: "FIRST" as const, label: "First Term", started: true },
  { term: "SECOND" as const, label: "Second Term", started: true },
];

// Radix Checkbox measures its box; jsdom has no ResizeObserver.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

afterEach(cleanup);

describe("LlcReportsClient", () => {
  it("splits subjects into English and Filipino tabs", () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    expect(screen.getByRole("tab", { name: "English" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("region", { name: "Grade 2 English" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Grade 1 Filipino" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Filipino" }));
    expect(screen.getByRole("region", { name: "Grade 1 Filipino" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Grade 2 English" })).toBeNull();
  });

  it("says so when a tab has no class", () => {
    render(<LlcReportsClient subjects={[subjects[1]]} terms={terms} canEdit />);
    expect(screen.getByRole("tab", { name: "Filipino" }).getAttribute("aria-selected")).toBe("true");
    fireEvent.click(screen.getByRole("tab", { name: "English" }));
    expect(screen.getByText(/no English class assigned/)).toBeTruthy();
  });

  it("files a First Term report from ticked competencies", async () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Fill in the First Term LLC Report of Sampaguita" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Segment onset and rime/ }));
    fireEvent.change(within(dialog).getByLabelText("Learners who got it"), { target: { value: "12" } });
    fireEvent.change(within(dialog).getByLabelText("Planned help"), { target: { value: "Daily drills" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit report" }));
    await waitFor(() => expect(saveLlcReport).toHaveBeenCalledTimes(1));
    expect(saveLlcReport.mock.calls[0][0]).toMatchObject({
      termSubjectId: "eng",
      term: "FIRST",
      tested: 30,
      items: [{ competency: "Segment onset and rime.", correct: 12, plan: "Daily drills" }],
    });
  });

  it("asks for a tick before submitting", async () => {
    saveLlcReport.mockClear();
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Fill in the First Term LLC Report of Sampaguita" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit report" }));
    expect(await within(dialog).findByText("Tick at least one competency.")).toBeTruthy();
    expect(saveLlcReport).not.toHaveBeenCalled();
  });

  it("keeps Second Term typed", async () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Fill in the Second Term LLC Report of Sampaguita" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryAllByRole("checkbox")).toHaveLength(0);
    expect(within(dialog).getByLabelText("Least learned competency")).toBeTruthy();
  });
});
