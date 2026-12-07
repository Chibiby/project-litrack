import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfilingList, type ProfilingListRow } from "@/components/aral/profiling-list";

// LearnerPagination (rendered by ProfilingList when totalPages > 1) uses
// PrefetchLink, which calls useRouter()/usePathname() eagerly — real
// next/navigation throws outside an app router, so it needs a mock here the
// same as every other list-navigation consumer test.
vi.mock("@/lib/actions/aral", () => ({ saveAralProfile: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), back: vi.fn(), push: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/teacher/aral/profiling",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("next/link", () => ({
  useLinkStatus: () => ({ pending: false }),
  default: ({ children, href, prefetch: _p, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

function row(overrides: Partial<ProfilingListRow> & { id: string }): ProfilingListRow {
  return {
    fullName: "Learner",
    gradeLabel: "Grade 5",
    sectionName: "Narra",
    done: false,
    lastUpdatedDisplay: "—",
    profile: null,
    ...overrides,
  };
}

const baseProps = {
  tabs: null,
  toolbar: null,
  totalCount: 1,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  status: "all" as const,
  canEdit: true,
};

describe("ProfilingList", () => {
  it("numbers rows absolutely across pages, in both the table and the phone list", () => {
    const rows = [row({ id: "a", fullName: "Ana" }), row({ id: "b", fullName: "Ben" })];
    render(
      <ProfilingList
        {...baseProps}
        rows={rows}
        totalCount={41}
        page={2}
        pageSize={20}
        totalPages={3}
      />
    );

    const table = within(screen.getByRole("table"));
    expect(table.getByText("21")).toBeTruthy();
    expect(table.getByText("22")).toBeTruthy();

    const list = screen.getByRole("list", { name: "ARAL learners" });
    expect(within(list).getByText("21")).toBeTruthy();
    expect(within(list).getByText("22")).toBeTruthy();
  });

  it("shows Completed and an Update profile button for a saved profile", () => {
    const rows = [row({ id: "a", fullName: "Ana Cruz", done: true, lastUpdatedDisplay: "Jan 15, 2026" })];
    render(<ProfilingList {...baseProps} rows={rows} totalCount={1} />);

    const table = within(screen.getByRole("table"));
    expect(table.getByText("Completed")).toBeTruthy();
    expect(table.getByRole("button", { name: "Update profile" })).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "ARAL learners" })).getByText("Completed")).toBeTruthy();
  });

  it("opens the profile form with its Save button in the Preview panel when a learner is picked", () => {
    const rows = [row({ id: "b", fullName: "Ben Reyes", done: false })];
    render(<ProfilingList {...baseProps} rows={rows} totalCount={1} />);

    expect(screen.getByText("No learner selected")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Complete profile" }));

    const panel = within(screen.getByRole("complementary", { name: "Selected learner" }));
    expect(panel.getByText("Ben Reyes")).toBeTruthy();
    expect(panel.getByRole("button", { name: "Save ARAL profile" })).toBeTruthy();
  });

  it("opens the profile read-only, with no Save button, when canEdit is false", () => {
    const rows = [row({ id: "a", fullName: "Ana", done: true })];
    render(<ProfilingList {...baseProps} rows={rows} totalCount={1} canEdit={false} />);

    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "View profile" }));
    const panel = within(screen.getByRole("complementary", { name: "Selected learner" }));
    expect(panel.queryByRole("button", { name: "Save ARAL profile" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Complete profile" })).toBeNull();
  });

  it("shows an em dash under the grade for a section-less learner", () => {
    const rows = [row({ id: "a", fullName: "Ana", sectionName: null })];
    render(<ProfilingList {...baseProps} rows={rows} totalCount={1} />);

    const table = within(screen.getByRole("table"));
    const dataRow = table.getAllByRole("row")[1];
    const cells = within(dataRow).getAllByRole("cell");
    // Columns: #, Learner, Grade (section under it), Profile Status, Last Updated, Action.
    expect(cells[2].textContent).toMatch(/^Grade 5—(Not set)?$/);
  });

  it("renders the EmptyState and no table when totalCount is 0", () => {
    render(<ProfilingList {...baseProps} rows={[]} totalCount={0} />);

    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("No ARAL learners")).toBeTruthy();
  });
});
