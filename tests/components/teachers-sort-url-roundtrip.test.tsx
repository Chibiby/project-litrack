import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

/**
 * The School Head Teachers list hands `TeachersActiveTable` a `list` built by
 * the real `page.tsx` (the walk-the-element-tree technique
 * `teachers-page-sort-wiring.test.ts` uses for an async Server Component),
 * then renders that table and exercises every navigation path a user has.
 */

beforeAll(() => {
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  window.HTMLElement.prototype.hasPointerCapture = vi.fn();
  window.HTMLElement.prototype.releasePointerCapture = vi.fn();
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const push = vi.fn();
let currentQuery = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, refresh: vi.fn(), prefetch: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/school-head/teachers",
  useSearchParams: () => new URLSearchParams(currentQuery),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const okResult = { ok: true as const };
vi.mock("@/lib/actions/school-head", () => ({
  clearRejectedTeacher: vi.fn(async () => okResult),
  removeTeacher: vi.fn(async () => okResult),
  setTeacherActive: vi.fn(async () => okResult),
}));
vi.mock("@/lib/actions/teacher", () => ({
  setTeacherAdvisorySection: vi.fn(async () => okResult),
  setTeacherAdvisorySetting: vi.fn(async () => okResult),
}));
vi.mock("@/lib/actions/avatar", () => ({
  removeUserAvatar: vi.fn(async () => ({ ok: true, dryRun: false })),
}));

// 45 so every count the page reads back (tab badge, filtered/search count)
// is large enough to produce more than one page — the pagination Next link
// only renders when `totalPages > 1`.
const findMany = vi.fn(async (..._args: unknown[]) => [] as unknown[]);
const gradeLevelFindMany = vi.fn(async (..._args: unknown[]) => [] as unknown[]);
const userCount = vi.fn(async (..._args: unknown[]) => 45);

vi.mock("@/lib/prisma", () => ({
  prismaFresh: {
    user: {
      findMany: (...args: unknown[]) => findMany(...(args as [])),
      count: (...args: unknown[]) => userCount(...(args as [])),
    },
    gradeLevel: {
      findMany: (...args: unknown[]) => gradeLevelFindMany(...(args as [])),
    },
    section: {
      groupBy: vi.fn(async () => [] as unknown[]),
    },
  },
}));

vi.mock("@/lib/school-head/view", () => ({
  resolveSchoolHeadView: vi.fn(async () => ({
    user: { id: "head-1" },
    view: { schoolId: "school-1", schoolName: null, isSuperAdminView: false },
  })),
}));

const { default: TeachersPage } = await import(
  "@/app/school-head/(app)/teachers/page"
);
const { TeachersActiveTable } = await import("@/components/teachers-active-table");
type ActiveTeacherRowType = Parameters<typeof TeachersActiveTable>[0]["rows"][number];
type TableListProp = NonNullable<Parameters<typeof TeachersActiveTable>[0]["list"]>;

const ROW: ActiveTeacherRowType = {
  id: "teacher-1",
  fullName: "Marivic Santos Cruz",
  listingName: "Cruz, Marivic Santos",
  email: "marivic@example.test",
  avatarPath: null,
  profileCompleted: true,
  approvedAt: "2026-06-01T00:00:00.000Z",
  learnerCount: 20,
  aralLearnerCount: 2,
  designation: "Teacher",
  advisoryMode: "DEFAULT",
  assignments: [{ sectionId: "sec-1", gradeName: "Grade 4", sectionName: "Sampaguita" }],
};

/** Walk `TeachersPage`'s returned tree to the `ActiveTeachersBody` element — same helper as `teachers-page-sort-wiring.test.ts`. */
function activeTeachersBodyElementOf(pageElement: ReactElement): ReactElement {
  const suspense = (pageElement.props as { children: ReactElement }).children;
  return (suspense.props as { children: ReactElement }).children;
}

function findTeachersActiveTableElement(node: ReactElement): ReactElement {
  // The body returns the table itself now that its notices ride inside it.
  if (node.type === TeachersActiveTable) return node;
  const children = (node.props as { children?: unknown }).children;
  const candidates = Array.isArray(children) ? children : [children];
  for (const child of candidates) {
    if (
      child &&
      typeof child === "object" &&
      "type" in child &&
      (child as ReactElement).type === TeachersActiveTable
    ) {
      return child as ReactElement;
    }
  }
  throw new Error("TeachersActiveTable element not found in ActiveTeachersBody output");
}

/**
 * The exact `list` prop `page.tsx` hands `TeachersActiveTable` for a given
 * query string — this is where the bug lived (the `searchParams` bag built
 * at `page.tsx:219-223`), so every scenario below renders whatever this
 * returns rather than hand-building a `list` object.
 */
async function listPropFor(
  searchParams: Record<string, string>
): Promise<TableListProp> {
  const pageElement = await TeachersPage({
    searchParams: Promise.resolve(searchParams),
  });
  const body = activeTeachersBodyElementOf(pageElement);
  const rendered = await (
    body.type as (props: unknown) => Promise<ReactElement>
  )(body.props);
  const tableElement = findTeachersActiveTableElement(rendered);
  return (tableElement.props as { list: TableListProp }).list;
}

/** The URL the shared toolbar reads; each test sets the query the user is on. */
function pick(fieldId: string, optionText: string) {
  if (!document.getElementById(fieldId)) {
    fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
  }
  fireEvent.click(document.getElementById(fieldId) as HTMLElement);
  fireEvent.click(within(screen.getByRole("listbox")).getByText(optionText));
}

function lastHref(): string {
  expect(push).toHaveBeenCalledTimes(1);
  return push.mock.calls[0][0] as string;
}

beforeEach(() => {
  vi.clearAllMocks();
  currentQuery = "";
  findMany.mockResolvedValue([]);
  gradeLevelFindMany.mockResolvedValue([]);
  userCount.mockResolvedValue(45);
});

afterEach(cleanup);

/**
 * The Teachers list uses the shared list toolbar (owner 2026-12-01), which
 * rebuilds every href from the URL itself — so a sort the user picked stays in
 * the URL through paging, filtering and searching.
 */
describe("Teachers list — sort survives URL round trips", () => {
  it("keeps the active sort in the pagination Next link", async () => {
    currentQuery = "sort=date-added";
    const list = await listPropFor({ sort: "date-added" });
    render(<TeachersActiveTable rows={[ROW]} list={list} />);

    const next = screen.getAllByRole("link", { name: /next/i })[0];
    expect(next.getAttribute("href")).toContain("sort=date-added");
  });

  it("keeps the active sort when changing the advisory filter", async () => {
    currentQuery = "sort=date-added";
    const list = await listPropFor({ sort: "date-added" });
    render(<TeachersActiveTable rows={[ROW]} list={list} />);

    pick("filter-advisory", "Floating");

    const href = lastHref();
    expect(href).toContain("sort=date-added");
    expect(href).toContain("advisory=floating");
  });

  it("picking a grade keeps the sort and clears a stale section", async () => {
    currentQuery = "sort=date-added&grade=g5&section=s-b&page=2";
    const list = {
      ...(await listPropFor({ sort: "date-added" })),
      grade: "g5",
      section: "s-b",
      gradeOptions: [
        { id: "g4", label: "Grade 4", sections: [{ id: "s-a", name: "Sampaguita" }] },
        { id: "g5", label: "Grade 5", sections: [{ id: "s-b", name: "Rosal" }] },
      ],
    };
    render(<TeachersActiveTable rows={[ROW]} list={list} />);

    pick("filter-grade", "Grade 4");

    const href = lastHref();
    expect(href).toContain("grade=g4");
    expect(href).toContain("sort=date-added");
    expect(href).not.toContain("section=");
    expect(href).not.toContain("page=");
  });

  it("disables Section until a grade is picked", async () => {
    const list = {
      ...(await listPropFor({})),
      gradeOptions: [{ id: "g4", label: "Grade 4", sections: [{ id: "s-a", name: "Sampaguita" }] }],
    };
    render(<TeachersActiveTable rows={[ROW]} list={list} />);
    fireEvent.click(screen.getByRole("button", { name: /^Filter/ }));
    expect(document.getElementById("filter-section")?.hasAttribute("disabled")).toBe(true);
  });

  it("keeps the active sort when submitting the search box", async () => {
    currentQuery = "sort=date-added";
    const list = await listPropFor({ sort: "date-added" });
    render(<TeachersActiveTable rows={[ROW]} list={list} />);

    const search = screen.getByRole("searchbox", { name: "Search teachers" });
    fireEvent.change(search, { target: { value: "cruz" } });
    fireEvent.keyDown(search, { key: "Enter" });

    const href = lastHref();
    expect(href).toContain("sort=date-added");
    expect(href).toContain("q=cruz");
  });

  it("omits the default alphabetical sort from the URL", async () => {
    const list = await listPropFor({});
    expect(list.searchParams.sort).toBeUndefined();

    render(<TeachersActiveTable rows={[ROW]} list={list} />);
    const next = screen.getAllByRole("link", { name: /next/i })[0];
    expect(next.getAttribute("href")).not.toContain("sort=");
  });

  it("reads rows per page from the toolbar's size param", async () => {
    const list = await listPropFor({ size: "50" });
    expect(list.pageSize).toBe(50);
    expect(list.defaultPageSize).toBe(20);
  });
});
