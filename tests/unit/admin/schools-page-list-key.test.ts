import { beforeEach, describe, expect, it, vi } from "vitest";
import { Suspense, type ReactElement } from "react";
import { listKey } from "@/lib/nav/list-params";

/**
 * `/admin/management/schools` wraps its data-fetching subtree in a `<Suspense key={...}>`
 * keyed by `listKey(searchParams, SCHOOLS_LIST_KEYS)`. Without that key the
 * boundary never re-suspends on a same-route searchParam change, so the
 * skeleton fallback never appears — this proves the key actually reacts to
 * the params that change which rows are shown, and ignores everything else.
 * Mirrors `accounts-page-list-key.test.ts`; see `schools-page-sort-wiring.test.ts`
 * for why the page element tree is walked instead of rendered.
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

const { default: SchoolsListPage, SCHOOLS_LIST_KEYS } = await import(
  "@/app/admin/management/schools/page"
);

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

/** Walk `SchoolsListPage`'s returned tree to its `Suspense` element. */
function suspenseElementOf(pageElement: ReactElement): ReactElement {
  const suspense = findElement(pageElement, (el) => el.type === Suspense);
  if (!suspense) throw new Error("Suspense not found in the page tree");
  return suspense;
}

beforeEach(() => {
  vi.clearAllMocks();
  findMany.mockResolvedValue([]);
  count.mockResolvedValue(0);
});

describe("SchoolsListPage — Suspense boundary key", () => {
  it("declares exactly the list-affecting params", () => {
    // `view` switches between the active and removed lists; `size` is rows per page.
    expect(SCHOOLS_LIST_KEYS).toEqual([
      "page",
      "sort",
      "region",
      "status",
      "district",
      "view",
      "size",
    ]);
  });

  it("does not change when the search text (q) changes, so the search box is not remounted", async () => {
    const before = suspenseElementOf(
      await SchoolsListPage({ searchParams: Promise.resolve({ q: "naidas" }) })
    );
    const after = suspenseElementOf(
      await SchoolsListPage({ searchParams: Promise.resolve({ q: "opong" }) })
    );

    expect(before.key).toBe(after.key);
    expect(SCHOOLS_LIST_KEYS).not.toContain("q");
  });

  it("changes when page, sort, region, or status change", async () => {
    const base = suspenseElementOf(
      await SchoolsListPage({ searchParams: Promise.resolve({}) })
    );

    const byPage = suspenseElementOf(
      await SchoolsListPage({ searchParams: Promise.resolve({ page: "2" }) })
    );
    const bySort = suspenseElementOf(
      await SchoolsListPage({ searchParams: Promise.resolve({ sort: "learners" }) })
    );
    const byRegion = suspenseElementOf(
      await SchoolsListPage({ searchParams: Promise.resolve({ region: "NCR" }) })
    );
    const byStatus = suspenseElementOf(
      await SchoolsListPage({ searchParams: Promise.resolve({ status: "active" }) })
    );

    expect(byPage.key).not.toBe(base.key);
    expect(bySort.key).not.toBe(base.key);
    expect(byRegion.key).not.toBe(base.key);
    expect(byStatus.key).not.toBe(base.key);
  });

  it("changes when the district filter changes", async () => {
    const base = suspenseElementOf(await SchoolsListPage({ searchParams: Promise.resolve({}) }));
    const byDistrict = suspenseElementOf(
      await SchoolsListPage({ searchParams: Promise.resolve({ district: "Alamada" }) })
    );
    expect(byDistrict.key).not.toBe(base.key);
  });

  it("does NOT change when an unrelated param changes", async () => {
    // `schoolId` stands in for a param that does not affect which rows show
    // on this list (unlike the accounts list, where it is a filter). It must
    // be absent from SCHOOLS_LIST_KEYS.
    expect(SCHOOLS_LIST_KEYS).not.toContain("schoolId");

    const before = suspenseElementOf(
      await SchoolsListPage({
        searchParams: Promise.resolve({ q: "naidas", schoolId: "a" } as never),
      })
    );
    const after = suspenseElementOf(
      await SchoolsListPage({
        searchParams: Promise.resolve({ q: "naidas", schoolId: "b" } as never),
      })
    );

    expect(before.key).toBe(after.key);
  });
});
