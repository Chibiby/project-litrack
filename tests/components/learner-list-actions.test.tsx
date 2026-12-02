import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { LearnerListRow } from "@/components/learners/learner-list-client";

/**
 * The roster's row controls. Edit lives in the Student Profile dialog, and since
 * the owner's 2026-12-03 redesign every row control sits in the Preview panel:
 * a click on a row shows View profile, Enroll as ARAL (only where enrolling is
 * still possible) and Remove there, and the table itself carries no controls.
 *
 * "Remove the edit button under Actions" is only observably true if nothing else
 * in a row still navigates to the edit form, so that is what is asserted here —
 * not merely the absence of an icon.
 */

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn();
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
});

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/teacher/learners",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("next/link", () => ({
  default: ({ children, href, prefetch: _p, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const getLearnerProfile = vi.fn();
vi.mock("@/lib/actions/learner-profile", () => ({
  getLearnerProfile: (...args: unknown[]) => getLearnerProfile(...(args as [])),
}));
const enrollRosterLearnersToAral = vi.fn(async () => ({
  ok: true,
  data: { enrolled: 1, redesignated: 0 },
}));
const archiveLearners = vi.fn(async () => ({
  ok: true,
  data: { archived: 1 },
}));
const restoreLearner = vi.fn(async () => ({ ok: true }));
vi.mock("@/lib/actions/learner", () => ({
  deleteLearners: vi.fn(async () => ({ ok: true })),
  archiveLearners: (...args: unknown[]) => archiveLearners(...(args as [])),
  restoreLearner: (...args: unknown[]) => restoreLearner(...(args as [])),
  toggleAralLearner: vi.fn(async () => ({ ok: true })),
  enrollRosterLearnersToAral: (...args: unknown[]) =>
    enrollRosterLearnersToAral(...(args as [])),
}));
// The teacher picker fetches this when it opens. Stubbed rather than left out:
// the module is a server action, so importing it for real would drag Prisma in.
const listAralTeacherOptions = vi.fn();
vi.mock("@/lib/actions/aral-teachers", () => ({
  listAralTeacherOptions: () => listAralTeacherOptions(),
}));
vi.mock("@/components/nav-prefetcher", () => ({
  invalidateNavWarm: vi.fn(),
  NavPrefetcher: () => null,
}));
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    loading: vi.fn(() => "toast-1"),
  },
}));

const { LearnerListClient } = await import(
  "@/components/learners/learner-list-client"
);

const ROWS: LearnerListRow[] = [
  {
    id: "learner-1",
    fullName: "Ana Santos",
    listingName: "Santos, Ana",
    age: 10,
    gender: "FEMALE",
    isAralLearner: false,
    archivedAt: null,
    englishReadingProfile: "INSTRUCTIONAL_DEVELOPING",
    filipinoReadingProfile: "INDEPENDENT_GRADE_READY",
    section: { id: "sec-1", name: "Sampaguita" },
    gradeLevelId: "grade-g3",
    gradeType: "G3",
  },
  {
    id: "learner-2",
    fullName: "Ben Cruz",
    listingName: "Cruz, Ben",
    age: 9,
    gender: "MALE",
    isAralLearner: true,
    archivedAt: null,
    englishReadingProfile: "FRUSTRATION_STRUGGLING",
    filipinoReadingProfile: "INSTRUCTIONAL_DEVELOPING",
    section: { id: "sec-1", name: "Sampaguita" },
    gradeLevelId: "grade-g3",
    gradeType: "G3",
  },
];

function renderRoster(isSuperAdmin = false, archivedView = false) {
  return render(
    <LearnerListClient
      gender="all"
      aralStatus="all"
      sections={[{ id: "sec-1", name: "Sampaguita" }]}
      isSuperAdmin={isSuperAdmin}
      learners={ROWS}
      page={1}
      pageSize={10}
      totalCount={ROWS.length}
      q=""
      archivedView={archivedView}
    />
  );
}

/** Pick a table row by its listing name; returns the Preview panel showing it. */
function pick(listingName: string): HTMLElement {
  const table = screen.getByRole("table");
  fireEvent.click(within(table).getByRole("button", { name: listingName }));
  return screen.getByRole("complementary", { name: "Selected learner" });
}

/** The data rows, excluding the header row. */
function bodyRows(): HTMLElement[] {
  return screen.getAllByRole("row").slice(1);
}

beforeEach(() => {
  vi.clearAllMocks();
  getLearnerProfile.mockResolvedValue({ ok: false, error: "Not found" });
  listAralTeacherOptions.mockResolvedValue({
    ok: true,
    data: {
      teachers: [
        {
          id: "self",
          name: "Marivic Reyes",
          advisoryLabel: "Grade 3 · Sampaguita",
          employmentType: "DEPED_PLANTILLA",
        },
        {
          id: "vol-1",
          name: "Jun Dela Cruz",
          advisoryLabel: null,
          employmentType: "NON_DEPED",
        },
      ],
      selfId: "self",
    },
  });
});

afterEach(cleanup);

describe("LearnerListClient — Actions column", () => {
  it("shows every learner and Removed as tabs, with no Learner Profiling button", () => {
    renderRoster();

    const tabs = screen.getByRole("navigation", { name: "Learner lists" });
    const active = within(tabs).getByRole("link", { name: "All learners" });
    expect(active.getAttribute("href")).toBe("/teacher/learners");
    expect(active.getAttribute("aria-current")).toBe("page");
    const removed = within(tabs).getByRole("link", { name: "Removed learners" });
    expect(removed.getAttribute("href")).toBe("/teacher/learners?filter=archived");
    expect(removed.getAttribute("aria-current")).toBeNull();
    expect(screen.queryByRole("link", { name: "Learner Profiling" })).toBeNull();
  });

  it("archives a selected learner instead of deleting their record", async () => {
    renderRoster();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Ana Santos" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(await screen.findByRole("radio", { name: /NLPA/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove" }));

    await waitFor(() => expect(archiveLearners).toHaveBeenCalledTimes(1));
  });

  it("hides an archived row at once, before the server answers", async () => {
    let settle!: (value: { ok: true; data: { archived: number } }) => void;
    archiveLearners.mockImplementationOnce(
      () => new Promise((resolve) => (settle = resolve))
    );
    renderRoster();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Ana Santos" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(await screen.findByRole("radio", { name: /NLPA/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("checkbox", { name: "Select Ana Santos", hidden: true })
      ).toBeNull()
    );
    // The confirm stays open until the server answers, so the roster is aria-hidden.
    expect(
      screen.getByRole("checkbox", { name: "Select Ben Cruz", hidden: true })
    ).toBeTruthy();
    settle({ ok: true, data: { archived: 1 } });
  });

  it("brings the row back when archiving fails", async () => {
    archiveLearners.mockResolvedValueOnce({ ok: false, error: "Nope" } as never);
    renderRoster();
    fireEvent.click(screen.getByRole("checkbox", { name: "Select Ana Santos" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(await screen.findByRole("radio", { name: /NLPA/ }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, remove" }));

    await waitFor(() => expect(archiveLearners).toHaveBeenCalledTimes(1));
    // The row returns only when the async transition (action -> callAction ->
    // toast -> rejection) settles and React commits the reverted optimistic
    // state at transition priority. That is several scheduler hops, so under
    // a loaded CPU it can outlast waitFor's 1s default; the assertion is
    // unchanged, only the budget for the mechanism is explicit.
    await waitFor(
      () =>
        expect(
          screen.getByRole("checkbox", { name: "Select Ana Santos", hidden: true })
        ).toBeTruthy(),
      { timeout: 10_000 }
    );
  }, 20_000);

  it("restores a learner from the archived view", async () => {
    renderRoster(false, true);
    const panel = pick("Santos, Ana");
    fireEvent.click(within(panel).getByRole("button", { name: /Restore/ }));

    expect(restoreLearner).toHaveBeenCalledTimes(1);
  });

  it("shows the picked learner's controls in the Preview, Enroll as ARAL only where it applies", () => {
    renderRoster();
    expect(bodyRows()).toHaveLength(2);
    // The table carries no controls of its own; a row click picks the learner.
    expect(within(screen.getByRole("table")).queryByRole("button", { name: /More actions/ })).toBeNull();

    // Ana is not in ARAL, so enrolling her is still an option.
    let panel = pick("Santos, Ana");
    expect(within(panel).getByRole("button", { name: "View profile" })).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Enroll as ARAL" })).toBeTruthy();
    expect(within(panel).getByRole("button", { name: "Remove" })).toBeTruthy();

    // Ben already is, so the panel offers no second enrolment — changing his
    // tutor lives on the profile dialog's ARAL tab instead.
    panel = pick("Cruz, Ben");
    expect(within(panel).queryByRole("button", { name: "Enroll as ARAL" })).toBeNull();
  });

  it("asks who will teacher before it enrolls anyone", async () => {
    renderRoster();
    const panel = pick("Santos, Ana");
    fireEvent.click(within(panel).getByRole("button", { name: "Enroll as ARAL" }));

    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Enroll Ana Santos in ARAL");
    expect(dialog.textContent).toContain("ARAL tutor");
    expect(listAralTeacherOptions).toHaveBeenCalled();

    // The picker is the gate, not a formality: the spark opens a choice and
    // writes nothing until it is confirmed.
    const trigger = await waitFor(() => within(dialog).getByRole("combobox"));
    expect(trigger.textContent).toContain("Myself");
    expect(enrollRosterLearnersToAral).not.toHaveBeenCalled();
  });

  it("enrolls with the chosen teacher once confirmed", async () => {
    renderRoster();
    const panel = pick("Santos, Ana");
    fireEvent.click(within(panel).getByRole("button", { name: "Enroll as ARAL" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => within(dialog).getByRole("combobox"));

    fireEvent.click(within(dialog).getByRole("button", { name: "Enroll" }));

    // Keeping the learner yourself sends no teacher at all — the action reads an
    // omitted designation as "whoever enrolled them".
    await waitFor(() =>
      expect(enrollRosterLearnersToAral).toHaveBeenCalledWith({
        learnerIds: ["learner-1"],
        aralTeacherId: undefined,
      })
    );
  });

  it("leaves no route to the edit form anywhere in the table", () => {
    renderRoster();
    const table = screen.getByRole("table");

    expect(table.querySelectorAll('a[href*="/edit"]')).toHaveLength(0);
    expect(
      within(table).queryByRole("link", { name: /edit/i })
    ).toBeNull();
    expect(
      within(table).queryByRole("button", { name: /^edit/i })
    ).toBeNull();
  });

  it("opens the profile dialog instead of navigating", async () => {
    renderRoster();
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(within(pick("Santos, Ana")).getByRole("button", { name: "View profile" }));

    // The row is state, not a route — nothing is pushed.
    expect(push).not.toHaveBeenCalled();
    expect(await screen.findByRole("dialog")).not.toBeNull();
    expect(getLearnerProfile).toHaveBeenCalledWith("learner-1");
  });

  it("re-targets the single dialog when a different row is viewed", async () => {
    renderRoster();
    fireEvent.click(within(pick("Santos, Ana")).getByRole("button", { name: "View profile" }));
    const dialog = await screen.findByRole("dialog");
    expect(getLearnerProfile).toHaveBeenLastCalledWith("learner-1");

    // The open dialog aria-hides the roster behind it, so a second row is only
    // reachable after closing — which is the point of the header ✕. (The stubbed
    // fetch fails here, so the footer shows its own Close too; take the header's.)
    const headerClose = within(dialog)
      .getAllByRole("button", { name: "Close" })
      .find((b) => !b.closest("footer"));
    expect(headerClose).toBeDefined();
    fireEvent.click(headerClose!);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(within(pick("Cruz, Ben")).getByRole("button", { name: "View profile" }));
    await screen.findByRole("dialog");

    expect(getLearnerProfile).toHaveBeenLastCalledWith("learner-2");
    // One dialog for the whole page, per the roster's own note.
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("keeps the View control for Super Admin", () => {
    renderRoster(true);
    const panel = pick("Santos, Ana");
    // View profile is the only control a read-only Super Admin gets.
    expect(
      within(panel).getAllByRole("button").map((b) => b.textContent?.trim())
    ).toEqual(["View profile"]);
    // Super Admin views read-only, so neither the row menu nor the selection
    // checkboxes are drawn in the table.
    expect(
      within(screen.getByRole("table")).queryByRole("button", { name: /More actions/ })
    ).toBeNull();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });
});
