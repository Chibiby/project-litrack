import { Suspense } from "react";
import { GraduationCap } from "lucide-react";
import { requireAdminScope } from "@/lib/auth/district-scope";
import {
  getDistrictLearnersPage,
  getLearnersSummary,
  LEARNERS_HUB_PAGE_SIZE,
  learnersHubTotalPages,
  listGradeOptions,
  listSectionOptions,
  parseLearnersHubParams,
  type LearnerHubRow,
  type LearnersHubParams,
  type LearnersHubSearchParams,
  type LearnersSummary,
} from "@/lib/admin/management";
import { districtListContext, type DistrictListContext } from "@/lib/district/management";
import { DISTRICT_ROUTES } from "@/lib/routes/district";
import { listKey } from "@/lib/nav/list-params";
import { parsePageSize } from "@/lib/ui/list-view-prefs";
import { exportDistrictLearnersList } from "@/lib/actions/scoped-list-export";
import { AppShell } from "@/components/app-shell";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { TableSectionSkeleton } from "@/components/loading";
import { AdminLearnersList } from "@/components/admin/management/admin-learners-list";
import type { ListFilterField } from "@/components/admin/management/list-filter-bar";
import {
  districtField,
  gradeField,
  learnerProgramFields,
  schoolField,
  sectionField,
  sexField,
} from "@/components/admin/management/filter-fields";
import { LearnersStatGroup, StatGroupSkeleton, SummaryUnavailable } from "@/components/admin/management/summary-cards";
import { NoDistrictsState } from "@/components/district/no-districts-state";
import { hasNoDistricts } from "@/components/district/scope-label";

export const dynamic = "force-dynamic";

/** Params that change the list's rows; `q` left out so typing keeps focus (see `listKey`). */
const LIST_KEYS = ["page", "tab", "sort", "size", "district", "schoolId", "grade", "section", "sex", "aral", "ip"] as const;

/**
 * The stat group covers every school the admin oversees, the way the division
 * page's covers the division: the filters and tabs narrow the list only.
 */
async function LearnersGroup({ ctx }: { ctx: DistrictListContext }) {
  let summary: LearnersSummary;
  try {
    summary = await getLearnersSummary({ districts: ctx.districts });
  } catch (err) {
    console.error("[DistrictLearnersPage] failed to load the stat group:", err);
    return <SummaryUnavailable what="learner" />;
  }
  return <LearnersStatGroup summary={summary} scope="Your schools" />;
}

async function directoryFilters(ctx: DistrictListContext, params: LearnersHubParams): Promise<ListFilterField[]> {
  const sections = await listSectionOptions({ schoolId: ctx.schoolId, grade: params.grade });
  // One filter per column, as on the division page; District only when the admin has more than one.
  return [
    ...(ctx.showDistrictFilter ? [districtField(ctx.districtOptions, ctx.district, ["schoolId", "section"])] : []),
    schoolField(ctx.schoolOptions, ctx.schoolId, ["section"]),
    gradeField(listGradeOptions(), params.grade, ["section"]),
    sectionField(sections, params.section, { schoolId: ctx.schoolId, grade: params.grade }),
    sexField(params.sex),
    ...learnerProgramFields(params.tab ?? "all", { aral: params.aral, ip: params.ip }),
  ];
}

async function DirectoryBody({ ctx, params }: { ctx: DistrictListContext; params: LearnersHubParams }) {
  let rows: LearnerHubRow[] = [];
  let totalCount = 0;
  let filters: ListFilterField[] = [];
  let dbAvailable = true;
  try {
    const [page, loaded] = await Promise.all([
      // No tab in the URL means All learners: removed learners have their own tab.
      getDistrictLearnersPage(ctx.districts, { ...params, tab: params.tab ?? "all" }),
      directoryFilters(ctx, params),
    ]);
    rows = page.rows;
    totalCount = page.totalCount;
    filters = loaded;
  } catch (err) {
    console.error("[DistrictLearnersPage] failed to load directory:", err);
    dbAvailable = false;
  }
  return (
    <>
      {!dbAvailable ? (
        <p className="mb-4 text-sm text-destructive">Could not load learners right now. The database may be unavailable.</p>
      ) : null}
      <AdminLearnersList
        rows={rows}
        filters={filters}
        basePath={DISTRICT_ROUTES.learners}
        listKey="district-learners"
        onExport={exportDistrictLearnersList}
        panel="facts"
        emptyDescription="Learners appear here once your schools add them."
        list={{
          page: params.page,
          pageSize: params.pageSize,
          defaultPageSize: LEARNERS_HUB_PAGE_SIZE,
          sort: params.sort ?? "alphabetical",
          totalPages: learnersHubTotalPages(totalCount, params.pageSize),
          totalCount,
          q: params.q,
        }}
      />
    </>
  );
}

/**
 * Every learner in the district admin's schools, in the division page's shape:
 * the stat group, then the tabbed list with a read-only panel beside it.
 * Every query is fenced to the admin's districts.
 */
export default async function DistrictLearnersPage({
  searchParams,
}: {
  searchParams: Promise<LearnersHubSearchParams>;
}) {
  const { user, scope } = await requireAdminScope();
  const raw = await searchParams;
  const ctx = await districtListContext(scope, { district: raw.district, schoolId: raw.schoolId });
  // The fenced district/school replace whatever the URL held.
  const params = parseLearnersHubParams(
    { ...raw, district: ctx.district, schoolId: ctx.schoolId },
    parsePageSize(raw.size, LEARNERS_HUB_PAGE_SIZE)
  );

  return (
    <AppShell framed title="Learners" role={user.role} userName={user.fullName || user.email} hideTitle>
      <PageSlide side="parent">
        <div className="mb-4">
          <SchoolHeadHero
            eyebrow="Management"
            eyebrowIcon={GraduationCap}
            title="Learners"
            subtitle="Every learner in your schools."
          />
        </div>
        {hasNoDistricts(scope) ? (
          <NoDistrictsState />
        ) : (
          <section aria-label="Learners" className="min-w-0 space-y-4">
            <Suspense fallback={<StatGroupSkeleton variant="learners" />}>
              <LearnersGroup ctx={ctx} />
            </Suspense>
            <Suspense
              key={listKey(raw, LIST_KEYS)}
              fallback={<TableSectionSkeleton rows={20} columns={5} className="border border-border/60 shadow-none" />}
            >
              <DirectoryBody ctx={ctx} params={params} />
            </Suspense>
          </section>
        )}
      </PageSlide>
    </AppShell>
  );
}
