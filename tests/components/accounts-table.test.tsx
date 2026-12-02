import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_LIST_SORTS } from "@/lib/admin/accounts";
import { districtField } from "@/components/admin/management/filter-fields";

/**
 * The Super Admin accounts table: one table per role (Teachers, School Heads,
 * District Admins, Admin Accounts). It must display the surname-first
 * `listingName`, never the denormalized `fullName` (same consistency rule as
 * `TeachersActiveTable`'s Name column), render the "Sort by" control wired to
 * keep the other filters while dropping `page`, and show only the columns that
 * make sense for the one role it lists — no Role column anywhere, a School
 * column for teachers and heads, a Districts column for district admins.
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
  usePathname: () => "/admin/management/teachers",
  useSearchParams: () => new URLSearchParams(currentQuery),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/actions/accounts", () => ({
  revealSchoolHeadPassword: vi.fn(),
  resetSchoolHeadPasswordToDefault: vi.fn(),
  resetTeacherPassword: vi.fn(),
  resetDistrictAdminPassword: vi.fn(),
  impersonateUser: vi.fn(),
  getAccountProfile: vi.fn(() => new Promise(() => {})),
}));

vi.mock("@/lib/actions/avatar", () => ({ removeUserAvatar: vi.fn() }));

const { AccountsTable } = await import("@/components/admin/accounts-table");
type AccountRowType = Parameters<typeof AccountsTable>[0]["rows"][number];

const ROW: AccountRowType = {
  id: "user-1",
  role: "TEACHER",
  fullName: "Marivic Santos Cruz",
  listingName: "Cruz, Marivic Santos",
  avatarPath: null,
  schoolId: "school-1",
  school: { id: "school-1", name: "Naidas T. Opong ES", schoolIdCode: "130554" },
  signIn: { kind: "email", value: "marivic@example.test", synthetic: false },
  isActive: true,
  mustChangePassword: false,
  approvalStatus: null,
  password: { kind: "never_stored" },
  signInHead: false,
  districtAdminDistricts: null,
  canRecoverByEmail: true,
  designation: null,
};

const DISTRICT_ADMIN_ROW: AccountRowType = {
  ...ROW,
  id: "user-2",
  role: "DISTRICT_ADMIN",
  fullName: "Ramon Dela Cruz",
  listingName: "Dela Cruz, Ramon",
  schoolId: null,
  school: null,
  signIn: { kind: "username", value: "rdelacruz" },
  districtAdminDistricts: ["Alamada", "Banga"],
};

const LIST = {
  page: 1,
  pageSize: 20,
  totalPages: 1,
  totalCount: 1,
  q: "",
};

const TEACHERS = { role: "TEACHER" as const, basePath: "/admin/management/teachers", filters: [] };
// Teachers and School Heads carry their sort in the list toolbar; district
// admins keep the "Sort by" select.
const HEADS = { role: "SCHOOL_HEAD" as const, basePath: "/admin/management/teachers", filters: [] };
// Admin Accounts sorts from the toolbar group like every other list.
const ADMINS = { role: "SUPER_ADMIN" as const, basePath: "/admin/admin-accounts", filters: [] };

beforeEach(() => {
  vi.clearAllMocks();
  currentQuery = "";
});

afterEach(cleanup);

function headers(): string[] {
  return screen.getAllByRole("columnheader").map((h) => h.textContent ?? "");
}

describe("AccountsTable — Name column", () => {
  it("renders listingName (surname-first), not fullName", () => {
    render(<AccountsTable rows={[ROW]} list={LIST} {...TEACHERS} />);

    expect(screen.getAllByText("Cruz, Marivic Santos").length).toBeGreaterThan(0);
    expect(screen.queryByText("Marivic Santos Cruz")).toBeNull();
  });
});

describe("AccountsTable — columns per role", () => {
  it("has no Role column on a one-role page, and a School column for teachers", () => {
    render(<AccountsTable rows={[ROW]} list={LIST} {...TEACHERS} />);
    const h = headers();
    expect(h).not.toContain("Role");
    expect(h).toContain("School");
    expect(h).not.toContain("Districts");
    // Teachers have no actions column: the controls live in the profile panel.
    expect(h).toEqual(["Name", "School", "Designation"]);
  });

  it("shows a picked teacher's profile and controls in the side panel", () => {
    render(<AccountsTable rows={[ROW]} list={LIST} {...TEACHERS} />);
    const panel = screen.getByRole("complementary", { name: "Selected teacher" });
    expect(within(panel).getByText("No teacher selected")).not.toBeNull();
    expect(within(document.querySelector("table") as HTMLElement).queryByRole("button", { name: /Sign in as/ })).toBeNull();

    const name = within(document.querySelector("table") as HTMLElement).getByRole("button", {
      name: "Cruz, Marivic Santos",
    });
    fireEvent.click(name);

    expect(name.getAttribute("aria-pressed")).toBe("true");
    expect(within(panel).getByRole("heading", { name: "Marivic Santos Cruz" })).not.toBeNull();
    expect(within(panel).getByRole("button", { name: /Sign in as/ })).not.toBeNull();
    expect(within(panel).getByRole("button", { name: /Reset/ })).not.toBeNull();
    expect(within(panel).queryByRole("button", { name: "View profile" })).toBeNull();
  });

  it("has no Role column and a School column for School Heads", () => {
    render(
      <AccountsTable
        rows={[{ ...ROW, role: "SCHOOL_HEAD" }]}
        list={LIST}
        role="SCHOOL_HEAD"
        basePath="/admin/management/school-heads"
        filters={[]}
      />
    );
    // Like Teachers: no actions column, the controls live in the profile panel.
    expect(headers()).toEqual(["Name", "School", "Status", "Password"]);
    const panel = screen.getByRole("complementary", { name: "Selected School Head" });
    expect(within(panel).getByText("No School Head selected")).not.toBeNull();
    fireEvent.click(
      within(document.querySelector("table") as HTMLElement).getByRole("button", { name: "Cruz, Marivic Santos" })
    );
    expect(within(panel).getByRole("button", { name: /Sign in as/ })).not.toBeNull();
  });

  it("shows a Districts column, not School, for District Admins", () => {
    render(
      <AccountsTable
        rows={[DISTRICT_ADMIN_ROW]}
        list={LIST}
        role="DISTRICT_ADMIN"
        basePath="/admin/management/district-admins"
        filters={[]}
      />
    );
    // Like Teachers: no actions column, the controls live in the profile panel.
    expect(headers()).toEqual(["Name", "Districts", "Status", "Password"]);
    expect(screen.getAllByText("Alamada, Banga").length).toBeGreaterThan(0);
    const panel = screen.getByRole("complementary", { name: "Selected district admin" });
    expect(within(panel).getByText("No district admin selected")).not.toBeNull();
  });

  it("says so when a District Admin has no district assigned", () => {
    render(
      <AccountsTable
        rows={[{ ...DISTRICT_ADMIN_ROW, districtAdminDistricts: [] }]}
        list={LIST}
        role="DISTRICT_ADMIN"
        basePath="/admin/management/district-admins"
        filters={[]}
      />
    );
    expect(screen.getAllByText("No district assigned").length).toBeGreaterThan(0);
  });

  it("has neither School nor Districts nor Role on the Admin Accounts page", () => {
    render(
      <AccountsTable
        rows={[{ ...ROW, role: "SUPER_ADMIN", school: null, schoolId: null }]}
        list={LIST}
        role="SUPER_ADMIN"
        basePath="/admin/admin-accounts"
        filters={[]}
      />
    );
    expect(headers()).toEqual(["Name", "Status", "Password", "Actions"]);
  });

  it("names the teachers list with tabs instead of a counted title", () => {
    render(<AccountsTable rows={[ROW]} list={{ ...LIST, totalCount: 1234 }} {...TEACHERS} />);
    expect(screen.queryByRole("heading", { name: /Teachers/ })).toBeNull();
    expect(screen.getByRole("tab", { name: "All teachers" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
      "All teachers",
      "All ARAL tutors",
      "ARAL volunteers",
      "Pending teachers",
    ]);
  });

  it("labels the search box for the role", () => {
    render(<AccountsTable rows={[ROW]} list={LIST} {...TEACHERS} />);
    expect(screen.getByRole("searchbox", { name: "Search teachers" })).not.toBeNull();
  });
});

describe("AccountsTable — Sort by", () => {
  const baseList = { ...LIST, q: "cruz" };

  it("renders the Sort by control when list carries sort + sortOptions", () => {
    render(
      <AccountsTable
        rows={[ROW]}
        list={{ ...baseList, sort: "alphabetical", sortOptions: ACCOUNT_LIST_SORTS.options }}
        {...ADMINS}
      />
    );
    // Every list sorts from the toolbar button group now, Admin Accounts too.
    expect(screen.getByRole("button", { name: /^Sort: / })).not.toBeNull();
  });

  it("puts the School Heads' sort in the toolbar, not the Sort by select", () => {
    render(
      <AccountsTable
        rows={[ROW]}
        list={{ ...baseList, sort: "alphabetical", sortOptions: ACCOUNT_LIST_SORTS.options }}
        {...HEADS}
      />
    );
    expect(screen.queryByLabelText("Sort by")).toBeNull();
    expect(screen.getByRole("button", { name: /^Sort: / })).not.toBeNull();
  });

  it("puts the District Admins' sort in the toolbar, not the Sort by select", () => {
    render(
      <AccountsTable
        rows={[DISTRICT_ADMIN_ROW]}
        list={{ ...baseList, sort: "alphabetical", sortOptions: ACCOUNT_LIST_SORTS.options }}
        role="DISTRICT_ADMIN"
        basePath="/admin/management/district-admins"
        filters={[]}
      />
    );
    expect(screen.queryByLabelText("Sort by")).toBeNull();
    expect(screen.getByRole("button", { name: /^Sort: / })).not.toBeNull();
  });

  it("puts the teachers' sort in the toolbar, not the Sort by select", () => {
    render(
      <AccountsTable
        rows={[ROW]}
        list={{ ...baseList, sort: "alphabetical", sortOptions: ACCOUNT_LIST_SORTS.options }}
        {...TEACHERS}
      />
    );
    expect(screen.queryByLabelText("Sort by")).toBeNull();
    expect(screen.getByRole("button", { name: /^Sort: / })).not.toBeNull();
  });

  it("omits the Sort by control when list has no sort info", () => {
    render(<AccountsTable rows={[ROW]} list={baseList} {...TEACHERS} />);
    expect(screen.queryByLabelText("Sort by")).toBeNull();
  });

  it("choosing a different sort preserves the search and active filters and drops page", async () => {
    currentQuery = "page=3&district=Alamada";
    render(
      <AccountsTable
        rows={[ROW]}
        list={{
          ...baseList,
          page: 3,
          sort: "alphabetical",
          sortOptions: ACCOUNT_LIST_SORTS.options,
        }}
        role="SUPER_ADMIN"
        basePath="/admin/management/teachers"
        filters={[districtField([{ district: "Alamada", schools: 4 }], "Alamada")]}
      />
    );

    fireEvent.keyDown(screen.getByRole("button", { name: /^Sort: / }), { key: "Enter" });
    const menu = await screen.findByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitemradio", { name: "Date added" }));

    expect(push).toHaveBeenCalledTimes(1);
    const href = push.mock.calls[0][0] as string;
    expect(href.startsWith("/admin/management/teachers?")).toBe(true);
    expect(href).toContain("sort=date-added");
    expect(href).toContain("q=cruz");
    expect(href).toContain("district=Alamada");
    expect(href).not.toContain("page=");
    // The role is fixed by the page; it never rides along in the URL.
    expect(href).not.toContain("role=");
  });
});
