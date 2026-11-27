import { Suspense } from "react";
import { Users } from "lucide-react";
import { requireAdminScope } from "@/lib/auth/district-scope";
import { ACCOUNTS_PAGE_SIZE, ACCOUNT_LIST_SORTS, accountsTotalPages, type AccountsParams } from "@/lib/admin/accounts";
import {
  getDistrictTeachersPage,
  getTeachersSummary,
  listGradeOptions,
  listSectionOptions,
  parseTeachersParams,
  type DistrictTeacherRow,
  type PeopleSearchParams,
  type TeachersSummary,
} from "@/lib/admin/management";
import { districtListContext, type DistrictListContext } from "@/lib/district/management";
import { DISTRICT_ROUTES } from "@/lib/routes/district";
import { listKey } from "@/lib/nav/list-params";
import { parsePageSize } from "@/lib/ui/list-view-prefs";
import { AppShell } from "@/components/app-shell";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { TableSectionSkeleton } from "@/components/loading";
import type { ListFilterField } from "@/components/admin/management/list-filter-bar";
import {
  districtField,
  gradeField,
  schoolField,
  sectionField,
  teacherFacetFields,
} from "@/components/admin/management/filter-fields";
import { TEACHER_FACET_KEYS, teacherFacetsForTab } from "@/lib/teachers/teacher-filters";
import { StatGroupSkeleton, SummaryUnavailable, TeachersSummaryCards } from "@/components/admin/management/summary-cards";
import { DistrictTeachersList } from "@/components/district/district-teachers-list";
import { NoDistrictsState } from "@/components/district/no-districts-state";
import { hasNoDistricts } from "@/components/district/scope-label";

export const dynamic = "force-dynamic";

const LIST_KEYS = ["page", "tab", "sort", "size", "district", "schoolId", "grade", "section", ...TEACHER_FACET_KEYS] as const;
/** The division Teachers page's sorts, less Role (one role here). */
const SORT_OPTIONS = ACCOUNT_LIST_SORTS.options.filter((o) => o.value !== "role");

/**
 * The stat group covers every school the admin oversees, like the division
 * page's covers the division: the filters and tabs narrow the list only.
 */
async function TeachersGroup({ ctx }: { ctx: DistrictListContext }) {
  let summary: TeachersSummary;
  try {
    summary = await getTeachersSummary({ districts: ctx.districts });
  } catch (err) {
    console.error("[DistrictTeachersPage] failed to load summary:", err);
    return <SummaryUnavailable what="teacher" />;
  }
  return <TeachersSummaryCards summary={summary} scope="Your schools" />;
}

async function listFilters(ctx: DistrictListContext, params: AccountsParams): Promise<ListFilterField[]> {
  const district = ctx.showDistrictFilter ? [districtField(ctx.districtOptions, ctx.district, ["schoolId", "section"])] : [];
  const facets = teacherFacetFields(params.facets ?? {}, { status: true, tab: params.tab });
  // Grade and section filter by advisory section; a tab with no advisory drops them.
  if (!teacherFacetsForTab(params.tab).advisory) {
    return [...district, schoolField(ctx.schoolOptions, ctx.schoolId), ...facets];
  }
  const sections = await listSectionOptions({ schoolId: ctx.schoolId, grade: params.grade });
  return [
    ...district,
    schoolField(ctx.schoolOptions, ctx.schoolId, ["section"]),
    gradeField(listGradeOptions(), params.grade, ["section"]),
    sectionField(sections, params.section, { schoolId: ctx.schoolId, grade: params.grade }),
    ...facets,
  ];
}

async function TeacherList({ ctx, params }: { ctx: DistrictListContext; params: AccountsParams }) {
  let rows: DistrictTeacherRow[] = [];
  let totalCount = 0;
  let filters: ListFilterField[] = [];
  let dbAvailable = true;
  try {
    const [page, loaded] = await Promise.all([getDistrictTeachersPage(ctx.districts, params), listFilters(ctx, params)]);
    rows = page.rows;
    totalCount = page.totalCount;
    filters = loaded;
  } catch (err) {
    console.error("[DistrictTeachersPage] failed to load list:", err);
    dbAvailable = false;
  }
  return (
    <>
      {!dbAvailable ? (
        <p className="mb-4 text-sm text-destructive">Could not load teachers right now. The database may be unavailable.</p>
      ) : null}
      <DistrictTeachersList
        rows={rows}
        filters={filters}
        basePath={DISTRICT_ROUTES.teachers}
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
 * Every teacher in the district admin's schools, in the division Teachers
 * page's shape, read-only: no sign-in, password or approval controls; those
 * stay with the School Head and the division. Fenced to the admin's districts.
 */
export default async function DistrictTeachersPage({
  searchParams,
}: {
  searchParams: Promise<PeopleSearchParams & { size?: string }>;
}) {
  const { user, scope } = await requireAdminScope();
  const raw = await searchParams;
  const ctx = await districtListContext(scope, { district: raw.district, schoolId: raw.schoolId });
  const parsed = parseTeachersParams(
    { ...raw, district: ctx.district, schoolId: ctx.schoolId },
    parsePageSize(raw.size, ACCOUNTS_PAGE_SIZE)
  );
  const params: AccountsParams = {
    ...parsed,
    // A section only means something with a school chosen.
    section: ctx.schoolId ? parsed.section : undefined,
    sort: SORT_OPTIONS.some((o) => o.value === parsed.sort) ? parsed.sort : ACCOUNT_LIST_SORTS.parse(undefined),
  };

  return (
    <AppShell framed title="Teachers" role={user.role} userName={user.fullName || user.email} hideTitle>
      <PageSlide side="parent">
        <div className="mb-4">
          <SchoolHeadHero eyebrow="Management" eyebrowIcon={Users} title="Teachers" subtitle="Every teacher in your schools." />
        </div>
        {hasNoDistricts(scope) ? (
          <NoDistrictsState />
        ) : (
          <section aria-label="Teachers" className="min-w-0 space-y-4">
            <Suspense fallback={<StatGroupSkeleton variant="teachers" />}>
              <TeachersGroup ctx={ctx} />
            </Suspense>
            <Suspense
              key={listKey(raw, LIST_KEYS)}
              fallback={<TableSectionSkeleton rows={20} columns={4} className="border border-border/60 shadow-none" />}
            >
              <TeacherList ctx={ctx} params={params} />
            </Suspense>
          </section>
        )}
      </PageSlide>
    </AppShell>
  );
}
