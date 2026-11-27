import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, School } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  SCHOOLS_LIST_SORTS,
  SCHOOLS_PAGE_SIZE,
  getRemovedSchools,
  getSchoolsListPage,
  parseSchoolsListParams,
  schoolsTotalPages,
} from "@/lib/cache/schools-list";
import { AdminPage } from "@/components/admin/admin-page";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { Surface, SurfaceBody } from "@/components/ui/surface";
import { DashboardGlass } from "@/components/dashboard/dashboard-glass";
import { SchoolsTable, type SchoolRow } from "@/components/schools-table";
import { RemovedSchoolsTable, type RemovedSchoolTableRow } from "@/components/removed-schools";
import { TableSectionSkeleton } from "@/components/loading";
import {
  SchoolsStatGroup,
  StatGroupSkeleton,
  SummaryUnavailable,
} from "@/components/admin/management/summary-cards";
import { countLiveSchools, getSchoolActivityRows } from "@/lib/admin/school-activity";
import { activeByDistrict, parseActivityRange } from "@/lib/admin/school-activity-shape";
import { getAdminBento } from "@/lib/dashboard/admin-bento";
import { listDistrictOptions } from "@/lib/admin/management";
import { listKey } from "@/lib/nav/list-params";
import { parsePageSize } from "@/lib/ui/list-view-prefs";
import { ADMIN_ROUTES } from "@/lib/routes/admin";

/**
 * Params that change which rows the schools list shows — see `listKey`.
 * `q` is left out: search runs as you type, and a remount on each search would
 * drop the search box's focus.
 */
export const SCHOOLS_LIST_KEYS = ["page", "sort", "region", "status", "district", "view", "size"] as const;

export const dynamic = "force-dynamic";

type SchoolsSearchParams = {
  page?: string;
  q?: string;
  region?: string;
  status?: string;
  district?: string;
  sort?: string;
  view?: string;
  size?: string;
  /** The active-schools chart's range: 7d, 30d (default) or sy. */
  activity?: string;
};

interface PageProps {
  searchParams: Promise<SchoolsSearchParams>;
}

async function RemovedSchoolsBody() {
  let rows: RemovedSchoolTableRow[] = [];
  let dbAvailable = true;

  try {
    const removed = await getRemovedSchools();
    rows = removed.map((school) => ({
      id: school.id,
      name: school.name,
      schoolIdCode: school.schoolIdCode,
      isDemo: school.isDemo,
      removedAt: school.removedAt.toISOString(),
      users: school.users,
      learners: school.learners,
    }));
  } catch (err) {
    console.error("[SchoolsListPage] failed to load removed schools:", err);
    dbAvailable = false;
  }

  return (
    <>
      {!dbAvailable ? (
        <p className="mb-4 text-sm text-destructive">
          Could not load removed schools right now. The database may be unavailable.
        </p>
      ) : null}
      <Surface as="section" className="min-w-0 rounded-lg">
        <SurfaceBody className="p-3 sm:p-5">
          <RemovedSchoolsTable schools={rows} />
        </SurfaceBody>
      </Surface>
    </>
  );
}

async function loadSchoolFigures() {
  const [total, bento, rows] = await Promise.all([countLiveSchools(), getAdminBento(), getSchoolActivityRows()]);
  return { total, bento, rows };
}

/**
 * The Schools stat group: live schools, the dashboard's compliance figures
 * (current school year, same source as the dashboard bento) and active
 * schools per district over the picked range.
 */
async function SchoolsStatBody({ activity }: { activity: string | undefined }) {
  const range = parseActivityRange(activity);
  let data: Awaited<ReturnType<typeof loadSchoolFigures>>;
  try {
    data = await loadSchoolFigures();
  } catch (err) {
    console.error("[SchoolsListPage] failed to load school figures:", err);
    return <SummaryUnavailable what="school" />;
  }
  const c = data.bento.counts;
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

async function SchoolsTableBody({ searchParams }: { searchParams: SchoolsSearchParams }) {
  const list = parseSchoolsListParams(searchParams, parsePageSize(searchParams.size, SCHOOLS_PAGE_SIZE));
  let tableData: SchoolRow[] = [];
  let totalCount = 0;
  let districtOptions: string[] = [];
  let dbAvailable = true;

  try {
    const [page, districts] = await Promise.all([getSchoolsListPage(list), listDistrictOptions()]);
    tableData = page.rows;
    totalCount = page.totalCount;
    districtOptions = districts.map((d) => d.district);
  } catch (err) {
    // DATABASE_URL missing or Prisma unavailable — degrade to an empty table
    // instead of a 500. requireUser already verified the session.
    console.error("[SchoolsListPage] failed to load schools:", err);
    dbAvailable = false;
  }

  return (
    <>
      {!dbAvailable ? (
        <p className="mb-4 text-sm text-destructive">
          Could not load schools right now. The database may be unavailable.
        </p>
      ) : null}
      <SchoolsTable
        toolbar
        schools={tableData}
        districtOptions={districtOptions}
        list={{
          page: list.page,
          totalPages: schoolsTotalPages(totalCount, list.pageSize),
          totalCount,
          pageSize: list.pageSize,
          q: list.q,
          region: list.region,
          status: list.status,
          district: list.district ?? "",
          sort: list.sort,
          sortOptions: SCHOOLS_LIST_SORTS.options,
        }}
      />
      {/* The Active / Removed toggle was removed (owner request 2026-11-27);
          removed schools stay one link away so they can still be restored. */}
      <div className="flex justify-end px-1 text-xs">
        <Link
          href={`${ADMIN_ROUTES.schools}?view=removed`}
          className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline lg:min-h-0"
        >
          Removed schools
        </Link>
      </div>
    </>
  );
}

export default async function SchoolsListPage({ searchParams }: PageProps) {
  const user = await requireUser("SUPER_ADMIN");
  const params = await searchParams;
  const removedView = params.view === "removed";

  return (
    <PageSlide side="parent" forwardHrefPrefix={`${ADMIN_ROUTES.schools}/`}>
      <AdminPage
        title="Schools"
        role={user.role}
        userName={user.fullName || user.email}
        hero={
          <SchoolHeadHero
            eyebrow="Division"
            eyebrowIcon={School}
            title="Schools"
            subtitle="Every registered school. Open one as its School Head, switch it off, or reset its head's password."
          />
        }
      >
        {removedView ? (
          <>
            <Link
              href={ADMIN_ROUTES.schools}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden /> Back to schools
            </Link>
            <Suspense fallback={<TableSectionSkeleton rows={8} columns={5} />}>
              <RemovedSchoolsBody />
            </Suspense>
          </>
        ) : (
          // One container like the Teachers page: the stat group, then the list.
          <DashboardGlass>
            <Surface as="section" aria-label="Schools" className="min-w-0 space-y-4 rounded-lg p-3 sm:p-4">
              <Suspense fallback={<StatGroupSkeleton variant="teachers" />}>
                <SchoolsStatBody activity={params.activity} />
              </Suspense>
              <Suspense
                key={listKey(params, SCHOOLS_LIST_KEYS)}
                fallback={<TableSectionSkeleton rows={10} columns={8} className="border border-border/60 shadow-none" />}
              >
                <SchoolsTableBody searchParams={params} />
              </Suspense>
            </Surface>
          </DashboardGlass>
        )}
      </AdminPage>
    </PageSlide>
  );
}
