import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
type Res = { ok: true; first: boolean } | { ok: false; error: string; code: string };
const saveLlcEntry = vi.fn(async (..._args: unknown[]): Promise<Res> => ({ ok: true, first: true }));
vi.mock("@/lib/actions/subject-assignment", () => ({
  saveLlcEntry: (...a: unknown[]) => saveLlcEntry(...a),
}));

const { LlcReportsClient } = await import("@/components/terms/llc-reports-client");
const { llcCompetencyList } = await import("@/lib/terms/llc-competencies");
const { entryDraftKey } = await import("@/lib/terms/llc-draft");
type Subjects = Parameters<typeof LlcReportsClient>[0]["subjects"];

const sections = [
  { id: "sec-1", name: "Sampaguita", learnerCount: 30 },
  { id: "sec-2", name: "Rosal", learnerCount: 28 },
];
const english: Subjects[number] = {
  id: "eng",
  name: "English",
  gradeType: "G2",
  gradeLabel: "Grade 2",
  sections,
  entries: {},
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
  saveLlcEntry.mockClear();
});
afterEach(cleanup);

const openEntry = async (verb = "Fill in") => {
  fireEvent.click(screen.getByRole("button", { name: `${verb} the First Term LLC entry of Grade 2 English` }));
  return screen.findByRole("dialog");
};
const fillFeedback = (dialog: HTMLElement, hardest = words(11), practices = words(12)) => {
  fireEvent.change(within(dialog).getByLabelText(/hardest/), { target: { value: hardest } });
  fireEvent.change(within(dialog).getByLabelText(/best practices/), { target: { value: practices } });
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

  it("offers one entry per term for all sections, not one per section", () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    const card = screen.getByRole("region", { name: "Grade 2 English" });
    expect(within(card).getByText(/One entry per term for all 2 sections: Sampaguita, Rosal/)).toBeTruthy();
    expect(within(card).getAllByRole("button", { name: /First Term LLC entry/ })).toHaveLength(1);
  });

  it("locks a term with no competency list", () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    expect(screen.queryByRole("button", { name: /Second Term LLC entry/ })).toBeNull();
    expect(screen.getAllByText("No list yet").length).toBeGreaterThan(0);
  });

  it("sends a percent for every competency and the feedback in one save, then shows it completed", async () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    const dialog = await openEntry();
    const sliders = within(dialog).getAllByRole("slider");
    expect(sliders).toHaveLength(G2_LABELS.length);
    fireEvent.change(sliders[0], { target: { value: "40" } });
    fillFeedback(dialog);
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(saveLlcEntry).toHaveBeenCalledTimes(1));
    const sent = saveLlcEntry.mock.calls[0][0] as {
      items: { competency: string; percent: number }[];
      hardest: string;
    };
    expect(sent).toMatchObject({ termSubjectId: "eng", term: "FIRST", hardest: words(11) });
    expect(sent).not.toHaveProperty("sectionId");
    expect(sent.items.map((i) => i.competency)).toEqual(G2_LABELS);
    expect(sent.items[0].percent).toBe(40);
    expect(sent.items.slice(1).every((i) => i.percent === 0)).toBe(true);
    expect(await screen.findByText("LLC Report completed")).toBeTruthy();
  });

  it("refuses short feedback before sending", async () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    const dialog = await openEntry();
    fillFeedback(dialog, words(3));
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));
    expect(await within(dialog).findByText("Write at least 10 words (now 3)")).toBeTruthy();
    expect(saveLlcEntry).not.toHaveBeenCalled();
  });

  it("types a percent after clicking the number, clamped to 100", async () => {
    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    const dialog = await openEntry();
    fireEvent.click(within(dialog).getAllByRole("button", { name: /^0%\. Type the percent/ })[0]);
    const box = within(dialog).getByRole("spinbutton");
    fireEvent.change(box, { target: { value: "250" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect((within(dialog).getAllByRole("slider")[0] as HTMLInputElement).value).toBe("100");
  });

  it("keeps percents and feedback through a reload, and keeps the draft when the save fails offline", async () => {
    saveLlcEntry.mockResolvedValueOnce({ ok: false, error: "You are offline.", code: "NETWORK_OFFLINE" });
    const first = render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    let dialog = await openEntry();
    fireEvent.change(within(dialog).getAllByRole("slider")[2], { target: { value: "25" } });
    fillFeedback(dialog);
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(saveLlcEntry).toHaveBeenCalledTimes(1));
    const saved = window.localStorage.getItem(entryDraftKey("eng", "FIRST")) ?? "";
    expect(saved).toContain("25");
    expect(saved).toContain("word10");
    first.unmount();

    render(<LlcReportsClient subjects={subjects} terms={terms} canEdit />);
    dialog = await openEntry("Continue");
    expect(within(dialog).getByText(/Restored the entries/)).toBeTruthy();
    expect((within(dialog).getAllByRole("slider")[2] as HTMLInputElement).value).toBe("25");
    expect((within(dialog).getByLabelText(/hardest/) as HTMLTextAreaElement).value).toBe(words(11));
  });

  it("shows a filed entry read-only, percents and feedback together, when editing is closed", async () => {
    const filed = {
      ...english,
      entries: {
        FIRST: {
          items: G2_LABELS.map((competency, i) => ({ competency, percent: i === 0 ? 30 : 0 })),
          hardest: "Reading long words was hardest",
          practices: "Daily read-alouds helped",
          submittedBy: "Ana Cruz",
          submittedAt: "2026-09-01T00:00:00.000Z",
        },
      },
    };
    render(<LlcReportsClient subjects={[filed]} terms={terms} canEdit={false} />);
    fireEvent.click(screen.getByRole("button", { name: "View the First Term LLC entry of Grade 2 English" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("30%")).toBeTruthy();
    expect(within(dialog).getByText("Reading long words was hardest")).toBeTruthy();
    expect(within(dialog).getByText("Daily read-alouds helped")).toBeTruthy();
  });
});
