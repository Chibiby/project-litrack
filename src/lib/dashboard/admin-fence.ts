import "server-only";
import { Prisma } from "@prisma/client";
import { scopeCacheKey, type AdminScope } from "@/lib/auth/admin-scope";
import { resolveScopeSchools } from "@/lib/summary/scope-schools";

/** The Division Admin's scope: every real school. The default for every dashboard read. */
export const DIVISION_SCOPE: AdminScope = { kind: "division" };

/**
 * Which schools one dashboard read counts, in the three shapes its queries
 * need. The Division and District Admin dashboards share every query; only
 * the fence differs.
 *
 * A district fence is the list of school ids `resolveScopeSchools` returns,
 * the same list every other district page takes its schools from, so the
 * dashboard can never count a school the rest of the portal hides. Its cache
 * key comes from `scopeCacheKey`, so two scopes never share an entry.
 */
export type DashboardFence = {
  scope: AdminScope;
  /** Cache key fragment. */
  key: string;
  /** `AND …` on a `"School"` row aliased `s`. */
  sql: Prisma.Sql;
  /** Prisma filter for a `School`. */
  schoolWhere: Prisma.SchoolWhereInput;
  /** The schools in scope; null for the whole division. */
  schoolIds: ReadonlySet<string> | null;
};

export async function dashboardFence(scope: AdminScope = DIVISION_SCOPE): Promise<DashboardFence> {
  // Admin views never count the demo tenant (owner decision 2026-11-27); the
  // demo district admin's fence is the one way in, and `resolveScopeSchools`
  // already decides it.
  const key = scopeCacheKey(scope, false);
  if (scope.kind === "division") {
    return {
      scope,
      key,
      sql: Prisma.sql`AND s."isDemo" = false`,
      schoolWhere: { deletedAt: null, isDemo: false },
      schoolIds: null,
    };
  }
  const ids = (await resolveScopeSchools(scope, false)).map((school) => school.id);
  return {
    scope,
    key,
    // No schools in scope must match nothing, never everything.
    sql: ids.length > 0 ? Prisma.sql`AND s."id" IN (${Prisma.join(ids)})` : Prisma.sql`AND false`,
    schoolWhere: { deletedAt: null, id: { in: ids } },
    schoolIds: new Set(ids),
  };
}
