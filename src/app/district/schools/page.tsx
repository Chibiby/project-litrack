import { Suspense } from "react";
import { School } from "lucide-react";
import { requireAdminScope } from "@/lib/auth/district-scope";
import type { AdminScope } from "@/lib/auth/admin-scope";
import { SCHOOLS_PAGE_SIZE, parseSchoolsListParams } from "@/lib/cache/schools-list";
import { getSchoolActivityRows } from "@/lib/admin/school-activity";
import { activeByDistrict, parseActivityRange } from "@/lib/admin/school-activity-shape";
import { getAdminBento } from "@/lib/dashboard/admin-bento";
import { DISTRICT_SCHOOL_SORT_OPTIONS, getDistrictSchoolsPage } from "@/lib/district/schools-list";
import { resolveScopeSchools } from "@/lib/summary/scope-schools";
import { DISTRICT_ROUTES } from "@/lib/routes/district";
import { listKey } from "@/lib/nav/list-params";
import { parsePageSize } from "@/lib/ui/list-view-prefs";
import { AppShell } from "@/components/app-shell";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { EmptyState } from "@/components/dashboard/empty-state";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";
import { SchoolsStatGroup, StatGroupSkeleton, SummaryUnavailable } from "@/components/admin/management/summary-cards";
import { SchoolsTable, type SchoolsTableRow } from "@/components/schools-table";
import { NoDistrictsState } from "@/components/district/no-districts-state";
import { hasNoDistricts } from "@/components/district/scope-label";

export const dynamic = "force-dynamic";

// `q` is left out: search runs as you type, and a remount on each search would
// drop the search box's focus.
const DISTRICT_SCHOOLS_LIST_KEYS = ["page", "status", "district", "sort", "size"] as const;

type SearchParams = { page?: string; q?: string; status?: string; district?: string; sort?: string; size?: string; activity?: string };

interface PageProps {
  searchParams: Promise<SearchParams>;
}

/**
 * The division Schools stat group, for the admin's schools: live schools, the
 * dashboard's compliance figures (same fenced source as the district
 * dashboard) and active schools per district over the picked range.
 */
async function SchoolsStatBody({ scope, activity }: { scope: AdminScope; activity: string | undefined }) {
  const range = parseActivityRange(activity);
  let data: { total: number; counts: Awaited<ReturnType<typeof getAdminBento>>["counts"]; rows: Awaited<ReturnType<typeof getSchoolActivityRows>> };
  try {
    const [schools, bento, rows] = await Promise.all([
      resolveScopeSchools(scope, false),
      getAdminBento(undefined, scope),
      getSchoolActivityRows(),
    ]);
    const ids = new Set(schools.map((s) => s.id));
    data = { total: schools.length, counts: bento.counts, rows: rows.filter((r) => ids.has(r.schoolId)) };
  } catch (err) {
    console.error("[DistrictSchoolsPage] failed to load school figures:", err);
    return <SummaryUnavailable what="school" />;
  }
  const c = data.counts;
  return (
    <SchoolsStatGroup
      total={data.total}
      compliance={{
        complete: c.completeDataSchools ?? 0,
        noData: c.noDataSchools ?? 0,
        notUpdated: c.notUpdatedSchools ?? 0,
        discrepancies: c.discrepancySchools ?? 0,
      }}
      districts={activeByDistrict(data.rows, range)}
      range={range}
    />
  );
}

async function DistrictSchoolsBody({ scope, searchParams }: { scope: AdminScope; searchParams: SearchParams }) {
  const list = parseSchoolsListParams(searchParams, parsePageSize(searchParams.size, SCHOOLS_PAGE_SIZE));
  let result: Awaited<ReturnType<typeof getDistrictSchoolsPage>>;
  try {
    result = await getDistrictSchoolsPage(scope, list);
  } catch (err) {
    console.error("[DistrictSchoolsPage] failed to load schools:", err);
    return (
      <p className="mb-4 text-sm text-destructive">
        Could not load schools right now. The database may be unavailable.
      </p>
    );
  }

  if (result.schools.length === 0) {
    return (
      <EmptyState
        title="No schools are assigned to your district yet"
        description="Schools appear here once the division office registers them under your districts."
        icon={School}
      />
    );
  }

  // From the admin's whole scope, not the filtered or paged rows: a search
  // that narrows to one district must not hide the column for a wider scope.
  const districts = [...new Set(result.schools.map((s) => s.district).filter((d): d is string => Boolean(d)))].sort(
    (a, b) => a.localeCompare(b)
  );
  const singleDistrict = scope.kind === "districts" && new Set(result.schools.map((s) => s.district ?? null)).size === 1;
  const rows: SchoolsTableRow[] = result.rows.map((school) => ({
    id: school.id,
    name: school.name,
    schoolIdCode: school.schoolIdCode,
    region: school.region,
    division: school.division,
    district: school.district,
    isActive: school.isActive,
    isDemo: false,
    users: school.users,
    learners: school.learners,
  }));

  return (
    <SchoolsTable
      toolbar
      schools={rows}
      districtOptions={singleDistrict ? undefined : districts}
      list={{
        page: result.page,
        totalPages: result.totalPages,
        totalCount: result.totalCount,
        pageSize: list.pageSize,
        q: list.q,
        region: "",
        status: list.status,
        district: list.district ?? "",
        sort: DISTRICT_SCHOOL_SORT_OPTIONS.some((o) => o.value === list.sort) ? list.sort : "alphabetical",
        sortOptions: DISTRICT_SCHOOL_SORT_OPTIONS,
      }}
      capabilities={{
        toggleActive: true,
        resetHead: true,
        edit: true,
        delete: false,
        openAsSchoolHead: false,
        create: false,
        exportList: "district",
        columns: "district",
        singleDistrict,
        basePath: DISTRICT_ROUTES.schools,
        emptyMessage: "No schools are assigned to your district yet.",
      }}
    />
  );
}

/** Every school in the district admin's districts, in the division Schools page's shape. */
export default async function DistrictSchoolsPage({ searchParams }: PageProps) {
  const { user, scope } = await requireAdminScope();
  const params = await searchParams;

  return (
    <AppShell framed title="Schools" role={user.role} userName={user.fullName || user.email} hideTitle>
      <PageSlide side="parent" forwardHrefPrefix={`${DISTRICT_ROUTES.schools}/`}>
        <div className="mb-4">
          <SchoolHeadHero
            eyebrow="Management"
            eyebrowIcon={School}
            title="Schools"
            subtitle="Every school in your districts."
          />
        </div>
        {hasNoDistricts(scope) ? (
          <NoDistrictsState />
        ) : (
          <section aria-label="Schools" className="min-w-0 space-y-4">
            <Suspense fallback={<StatGroupSkeleton variant="teachers" />}>
              <SchoolsStatBody scope={scope} activity={params.activity} />
            </Suspense>
            <Suspense
              key={listKey(params, DISTRICT_SCHOOLS_LIST_KEYS)}
              fallback={<ManagementListSkeleton figures={false} columns={5} />}
            >
              <DistrictSchoolsBody scope={scope} searchParams={params} />
            </Suspense>
          </section>
        )}
      </PageSlide>
    </AppShell>
  );
}
