import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { SCHOOLS_LIST_SORTS, schoolsListOrderBy } from "@/lib/cache/schools-list";

/**
 * Proves `/admin/management/schools` actually threads a non-empty `sortOptions` (and the
 * parsed `sort`) into the `SchoolsTable` it renders, and that the parsed sort
 * reaches the Prisma query `getSchoolsListPage` runs — not just that the
 * parser/registry exist. `SchoolsTable` itself already renders `SortSelect`
 * from these props (`src/components/schools-table.tsx`); what is untested
 * without this file is whether the page ever supplies them.
 *
 * `SchoolsTableBody` is an async Server Component and is not exported, so
 * rendering the page through `@testing-library/react` is not available here
 * (same constraint `teachers-page-sort-wiring.test.ts` documents). Instead,
 * the page's own returned element tree is walked to the `SchoolsTableBody`
 * element and its `SchoolsTable` child, exactly what React would do when
 * rendering this Suspense boundary.
 */

const findMany = vi.fn(async (..._args: unknown[]) => [] as unknown[]);
const count = vi.fn(async (..._args: unknown[]) => 0);

vi.mock("@/lib/prisma", () => ({
  prisma: {
    school: {
      findMany: (...args: unknown[]) => findMany(...(args as [])),
      count: (...args: unknown[]) => count(...(args as [])),
    },
  },
}));

vi.mock("@/lib/cache/unstable", () => ({
  cachedQuery: (fn: () => unknown) => fn(),
}));

// The page also loads district options and summary cards; neither is under test here.
vi.mock("@/lib/admin/management", () => ({
  listDistrictOptions: vi.fn(async () => []),
  demoSchoolExists: vi.fn(async () => false),
}));

vi.mock("@/lib/auth/session", () => ({
  requireUser: vi.fn(async () => ({
    role: "SUPER_ADMIN",
    fullName: "Admin Person",
    email: "admin@example.test",
  })),
}));

const { default: SchoolsListPage } = await import("@/app/admin/management/schools/page");

/** Depth-first search of an element tree for the first element `match` accepts. */
function findElement(node: unknown, match: (el: ReactElement) => boolean): ReactElement | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = findElement(child, match);
      if (hit) return hit;
    }
    return null;
  }
  if (!node || typeof node !== "object" || !("props" in node)) return null;
  const el = node as ReactElement;
  if (match(el)) return el;
  return findElement((el.props as { children?: unknown }).children, match);
}

/** Walk `SchoolsListPage`'s returned tree to the `SchoolsTableBody` element. */
function schoolsTableBodyElementOf(pageElement: ReactElement): ReactElement {
  const body = findElement(
    pageElement,
    (el) => typeof el.type === "function" && (el.type as { name?: string }).name === "SchoolsTableBody"
  );
  if (!body) throw new Error("SchoolsTableBody not found in the page tree");
  return body;
}

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([]);
  count.mockResolvedValue(0);
});

describe("SchoolsListPage — sort wiring reaches SchoolsTable and the Prisma query", () => {
  it("supplies a non-empty sortOptions and the default sort to SchoolsTable", async () => {
    const pageElement = await SchoolsListPage({
      searchParams: Promise.resolve({}),
    });
    const body = schoolsTableBodyElementOf(pageElement);
    const tableElement = (await (body.type as (props: unknown) => Promise<ReactElement>)(
      body.props
    )) as ReactElement;

    // The body renders a fragment holding <SchoolsTable list={...} />.
    const table = findElement(tableElement, (el) => "list" in (el.props as object));
    if (!table) throw new Error("SchoolsTable not found in the body");

    const list = (table.props as { list: { sort?: string; sortOptions?: unknown[] } }).list;
    expect(list.sort).toBe("alphabetical");
    expect(list.sortOptions).toBeDefined();
    expect((list.sortOptions as unknown[]).length).toBeGreaterThan(0);
    expect(list.sortOptions).toEqual(SCHOOLS_LIST_SORTS.options);
  });

  it("threads ?sort=learners into the same orderBy schoolsListOrderBy builds", async () => {
    const pageElement = await SchoolsListPage({
      searchParams: Promise.resolve({ sort: "learners" }),
    });
    const body = schoolsTableBodyElementOf(pageElement);
    await (body.type as (props: unknown) => Promise<unknown>)(body.props);

    expect(findMany).toHaveBeenCalledTimes(1);
    expect(findMany.mock.calls[0][0]).toMatchObject({
      orderBy: schoolsListOrderBy("learners"),
    });
  });
});
