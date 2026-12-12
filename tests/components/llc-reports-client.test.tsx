import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
type Res = { ok: true; sectionsLeft: number; feedbackDone: boolean } | { ok: false; error: string; code: string };
const saveLlcReport = vi.fn(
  async (..._args: unknown[]): Promise<Res> => ({ ok: true, sectionsLeft: 1, feedbackDone: false })
);
const saveLlcFeedback = vi.fn(async (..._args: unknown[]) => ({ ok: true as const }));
vi.mock("@/lib/actions/subject-assignment", () => ({
  saveLlcReport: (...a: unknown[]) => saveLlcReport(...a),
  saveLlcFeedback: (...a: unknown[]) => saveLlcFeedback(...a),
}));

const { LlcReportsClient } = await import("@/components/terms/llc-reports-client");
const { llcCompetencyList } = await import("@/lib/terms/llc-competencies");
const { reportDraftKey } = await import("@/lib/terms/llc-draft");
type Subjects = Parameters<typeof LlcReportsClient>[0]["subjects"];

const section = { id: "sec-1", name: "Sampaguita", learnerCount: 30 };
const english: Subjects[number] = {
  id: "eng",
  name: "English",
  gradeType: "G2",
  gradeLabel: "Grade 2",
  sections: [section],
  reports: {},
  feedback: {},
};
const filipino: Subjects[number] = { ...english, id: "fil", name: "Filipino", gradeType: "G1", gradeLabel: "Grade 1" };
const subjects: Subjects = [english, filipino];
const terms = [
  { term: "FIRST" as const, label: "First Term", started: true },
  { term: "SECOND" as const, label: "Second Term", started: true },
];
const G2_LABELS = llcCompetencyList("English", "G2", "FIRST")!.flatMap((g) => g.items.map((c) => c.label));
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

beforeEach(() => {
  window.localStorage.clear();
  saveLlcReport.mockClear();
  saveLlcFeedback.mockClear();
});
afterEach(cleanup);

const openReport = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Fill in the First Term LLC Report of Sampaguita" }));
  return screen.findByRole("dialog");
};

describe("LlcReportsClient", () => {
  it("splits subjects into English and Filipino tabs", () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    expect(screen.getByRole("tab", { name: "English" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("region", { name: "Grade 2 English" })).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Filipino" }));
    expect(screen.getByRole("region", { name: "Grade 1 Filipino" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Grade 2 English" })).toBeNull();
  });

  it("says so when a tab has no class", () => {
    render(<LlcReportsClient subjects={[filipino]} terms={terms} canEdit />);
    fireEvent.click(screen.getByRole("tab", { name: "English" }));
    expect(screen.getByText(/no English class assigned/)).toBeTruthy();
  });

  it("locks a term with no competency list", () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    expect(screen.queryByRole("button", { name: /Second Term LLC Report/ })).toBeNull();
    expect(screen.getAllByText("No list yet").length).toBeGreaterThan(0);
  });

  it("sends a percent for every competency, 0 for the ones left alone", async () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    const dialog = await openReport();
    const sliders = within(dialog).getAllByRole("slider");
    expect(sliders).toHaveLength(G2_LABELS.length);
    fireEvent.change(sliders[0], { target: { value: "40" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit report" }));
    await waitFor(() => expect(saveLlcReport).toHaveBeenCalledTimes(1));
    const sent = saveLlcReport.mock.calls[0][0] as { items: { competency: string; percent: number }[] };
    expect(sent).toMatchObject({ termSubjectId: "eng", sectionId: "sec-1", term: "FIRST" });
    expect(sent.items.map((i) => i.competency)).toEqual(G2_LABELS);
    expect(sent.items[0].percent).toBe(40);
    expect(sent.items.slice(1).every((i) => i.percent === 0)).toBe(true);
  });

  it("types a percent after clicking the number, clamped to 100", async () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    const dialog = await openReport();
    fireEvent.click(within(dialog).getAllByRole("button", { name: /^0%\. Type the percent/ })[0]);
    const box = within(dialog).getByRole("spinbutton");
    fireEvent.change(box, { target: { value: "250" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect((within(dialog).getAllByRole("slider")[0] as HTMLInputElement).value).toBe("100");
  });

  it("keeps entries through a reload and keeps the draft when the save fails offline", async () => {
    saveLlcReport.mockResolvedValueOnce({ ok: false, error: "You are offline.", code: "NETWORK_OFFLINE" });
    const first = render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    let dialog = await openReport();
    fireEvent.change(within(dialog).getAllByRole("slider")[2], { target: { value: "25" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit report" }));
    await waitFor(() => expect(saveLlcReport).toHaveBeenCalledTimes(1));
    expect(window.localStorage.getItem(reportDraftKey("eng", "sec-1", "FIRST"))).toContain("25");
    first.unmount();

    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Continue the First Term LLC Report of Sampaguita" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Restored the entries/)).toBeTruthy();
    expect((within(dialog).getAllByRole("slider")[2] as HTMLInputElement).value).toBe("25");
  });

  it("asks for the feedback after the last section, then shows it completed", async () => {
    saveLlcReport.mockResolvedValueOnce({ ok: true, sectionsLeft: 0, feedbackDone: false });
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    let dialog = await openReport();
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit report" }));
    expect(await screen.findByText("English LLC feedback")).toBeTruthy();
    dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/hardest/), { target: { value: words(3) } });
    fireEvent.change(within(dialog).getByLabelText(/best practices/), { target: { value: words(12) } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit feedback" }));
    expect(await within(dialog).findByText("Write at least 10 words (now 3)")).toBeTruthy();
    expect(saveLlcFeedback).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/hardest/), { target: { value: words(11) } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit feedback" }));
    await waitFor(() => expect(saveLlcFeedback).toHaveBeenCalledTimes(1));
    expect(saveLlcFeedback.mock.calls[0][0]).toMatchObject({ termSubjectId: "eng", term: "FIRST" });
    expect(await screen.findByText("LLC Report completed")).toBeTruthy();
  });

  it("opens the missing feedback on load when every section is filed", async () => {
    const filed = {
      ...english,
      reports: {
        "sec-1:FIRST": { items: [], submittedBy: null, submittedAt: "2026-09-01T00:00:00.000Z" },
      },
    };
    render(<LlcReportsClient subjects={[filed]} terms={terms} canEdit />);
    expect(await screen.findByText("English LLC feedback")).toBeTruthy();
  });
});
