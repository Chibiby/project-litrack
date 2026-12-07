import { Suspense } from "react";
import { UserCog } from "lucide-react";
import { requireAdminScope } from "@/lib/auth/district-scope";
import { ACCOUNTS_PAGE_SIZE, ACCOUNT_LIST_SORTS, accountsTotalPages, type AccountsParams } from "@/lib/admin/accounts";
import {
  getDistrictSchoolHeadsPage,
  getSchoolHeadActivity,
  parseSchoolHeadsParams,
  type DistrictSchoolHeadRow,
  type PeopleSearchParams,
  type SchoolHeadActivity,
} from "@/lib/admin/management";
import { districtListContext, type DistrictListContext } from "@/lib/district/management";
import { DISTRICT_ROUTES } from "@/lib/routes/district";
import { listKey } from "@/lib/nav/list-params";
import { parsePageSize } from "@/lib/ui/list-view-prefs";
import { AppShell } from "@/components/app-shell";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { ManagementListSkeleton } from "@/components/admin/management/management-list-skeleton";
import type { ListFilterField } from "@/components/admin/management/list-filter-bar";
import { districtField, schoolField } from "@/components/admin/management/filter-fields";
import { SchoolHeadsStatGroup, StatGroupSkeleton, SummaryUnavailable } from "@/components/admin/management/summary-cards";
import { DistrictSchoolHeadsList } from "@/components/district/district-school-heads-list";
import { NoDistrictsState } from "@/components/district/no-districts-state";
import { hasNoDistricts } from "@/components/district/scope-label";

export const dynamic = "force-dynamic";

const LIST_KEYS = ["page", "sort", "size", "district", "schoolId"] as const;
/** The division School Heads page's sorts, less Role (one role here). */
const SORT_OPTIONS = ACCOUNT_LIST_SORTS.options.filter((o) => o.value !== "role");

/** The stat group follows the District and School filters, as on the division page. */
async function SchoolHeadsGroup({ ctx }: { ctx: DistrictListContext }) {
  let activity: SchoolHeadActivity;
  try {
    activity = await getSchoolHeadActivity({
      districts: ctx.districts,
      district: ctx.district,
      schoolId: ctx.schoolId,
    });
  } catch (err) {
    console.error("[DistrictSchoolHeadsPage] failed to load summary:", err);
    return <SummaryUnavailable what="overview" />;
  }
  return <SchoolHeadsStatGroup activity={activity} scope="Your schools" />;
}

function listFilters(ctx: DistrictListContext): ListFilterField[] {
  const district = ctx.showDistrictFilter ? [districtField(ctx.districtOptions, ctx.district, ["schoolId"])] : [];
  return [...district, schoolField(ctx.schoolOptions, ctx.schoolId)];
}

async function SchoolHeadList({ ctx, params }: { ctx: DistrictListContext; params: AccountsParams }) {
  let rows: DistrictSchoolHeadRow[] = [];
  let totalCount = 0;
  let dbAvailable = true;
  try {
    const page = await getDistrictSchoolHeadsPage(ctx.districts, params);
    rows = page.rows;
    totalCount = page.totalCount;
  } catch (err) {
    console.error("[DistrictSchoolHeadsPage] failed to load list:", err);
    dbAvailable = false;
  }
  return (
    <>
      {!dbAvailable ? (
        <p className="mb-4 text-sm text-destructive">Could not load School Heads right now. The database may be unavailable.</p>
      ) : null}
      <DistrictSchoolHeadsList
        rows={rows}
        filters={listFilters(ctx)}
        basePath={DISTRICT_ROUTES.schoolHeads}
        list={{
          page: params.page,
          pageSize: params.pageSize,
          defaultPageSize: ACCOUNTS_PAGE_SIZE,
          totalPages: accountsTotalPages(totalCount, params.pageSize),
          totalCount,
          q: params.q,
          sort: params.sort,
          sortOptions: SORT_OPTIONS,
        }}
      />
    </>
  );
}

/**
 * Every School Head in the district admin's schools, in the division School
 * Heads page's shape, read-only: no sign-in, password or "sign in as"
 * controls; those stay with the division. Fenced to the admin's districts.
 */
export default async function DistrictSchoolHeadsPage({
  searchParams,
}: {
  searchParams: Promise<PeopleSearchParams & { size?: string }>;
}) {
  const { user, scope } = await requireAdminScope();
  const raw = await searchParams;
  const ctx = await districtListContext(scope, { district: raw.district, schoolId: raw.schoolId });
  const parsed = parseSchoolHeadsParams(
    { ...raw, district: ctx.district, schoolId: ctx.schoolId },
    parsePageSize(raw.size, ACCOUNTS_PAGE_SIZE)
  );
  const params: AccountsParams = {
    ...parsed,
    sort: SORT_OPTIONS.some((o) => o.value === parsed.sort) ? parsed.sort : ACCOUNT_LIST_SORTS.parse(undefined),
  };

  return (
    <AppShell framed title="School Heads" role={user.role} userName={user.fullName || user.email} hideTitle>
      <PageSlide side="parent">
        <div className="mb-4">
          <SchoolHeadHero
            eyebrow="Management"
            eyebrowIcon={UserCog}
            title="School Heads"
            subtitle="Every School Head in your schools."
          />
        </div>
        {hasNoDistricts(scope) ? (
          <NoDistrictsState />
        ) : (
          <section aria-label="School Heads" className="min-w-0 space-y-4">
            <Suspense key={listKey(raw, ["district", "schoolId"])} fallback={<StatGroupSkeleton variant="teachers" />}>
              <SchoolHeadsGroup ctx={ctx} />
            </Suspense>
            <Suspense key={listKey(raw, LIST_KEYS)} fallback={<ManagementListSkeleton figures={false} tabs={0} />}>
              <SchoolHeadList ctx={ctx} params={params} />
            </Suspense>
          </section>
        )}
      </PageSlide>
    </AppShell>
  );
}
