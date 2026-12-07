import "server-only";
import { prisma } from "@/lib/prisma";
import type { AdminScope } from "@/lib/auth/admin-scope";
import { SCHOOLS_LIST_SORTS, schoolsTotalPages, type SchoolsListParams, type SchoolsListSort } from "@/lib/cache/schools-list";
import { resolveScopeSchools } from "@/lib/summary/scope-schools";
import type { ScopeSchool } from "@/lib/summary/types";

/** The division Schools sorts a district list can honour (no region, division or date added). */
export const DISTRICT_SCHOOL_SORT_OPTIONS = SCHOOLS_LIST_SORTS.options.filter((o) =>
  (["alphabetical", "learners", "users", "status"] as readonly string[]).includes(o.value)
);

export type DistrictSchoolRow = ScopeSchool & { users: number; learners: number };

/**
 * A district admin's Schools list: every school in `scope` (from
 * `requireAdminScope`, never the request), filtered, sorted and paged like the
 * division list. A `district` outside the scope matches nothing in it, so a
 * hand-edited URL can only narrow the list. Users and Learners are the same
 * unfiltered counts the division list shows. Two queries.
 */
export async function getDistrictSchoolsPage(
  scope: AdminScope,
  list: SchoolsListParams
): Promise<{ rows: DistrictSchoolRow[]; totalCount: number; page: number; totalPages: number; schools: ScopeSchool[] }> {
  // The district portal never lists the demo tenant, whoever is viewing it.
  const schools = await resolveScopeSchools(scope, false);
  const q = list.q.toLowerCase();
  const filtered = schools.filter((school) => {
    if (list.status === "active" && !school.isActive) return false;
    if (list.status === "inactive" && school.isActive) return false;
    if (list.district && school.district !== list.district) return false;
    if (!q) return true;
    return (
      school.name.toLowerCase().includes(q) ||
      school.schoolIdCode.toLowerCase().includes(q) ||
      (school.district ?? "").toLowerCase().includes(q)
    );
  });

  const sort: SchoolsListSort = DISTRICT_SCHOOL_SORT_OPTIONS.some((o) => o.value === list.sort)
    ? list.sort
    : "alphabetical";
  const counts = new Map<string, { users: number; learners: number }>();
  if (filtered.length > 0) {
    const rows = await prisma.school.findMany({
      where: { id: { in: filtered.map((s) => s.id) } },
      select: { id: true, _count: { select: { users: true, learners: true } } },
    });
    for (const r of rows) counts.set(r.id, r._count);
  }
  const withCounts: DistrictSchoolRow[] = filtered.map((s) => ({
    ...s,
    users: counts.get(s.id)?.users ?? 0,
    learners: counts.get(s.id)?.learners ?? 0,
  }));
  const byName = (a: DistrictSchoolRow, b: DistrictSchoolRow) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  withCounts.sort((a, b) => {
    if (sort === "learners") return b.learners - a.learners || byName(a, b);
    if (sort === "users") return b.users - a.users || byName(a, b);
    if (sort === "status") return Number(b.isActive) - Number(a.isActive) || byName(a, b);
    return byName(a, b);
  });

  const totalPages = schoolsTotalPages(withCounts.length, list.pageSize);
  const page = Math.min(list.page, totalPages);
  const start = (page - 1) * list.pageSize;
  return {
    rows: withCounts.slice(start, start + list.pageSize),
    totalCount: withCounts.length,
    page,
    totalPages,
    schools,
  };
}
