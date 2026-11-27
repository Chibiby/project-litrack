import { Suspense } from "react";
import { GraduationCap } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  getLearnersHubPage,
  LEARNERS_HUB_PAGE_SIZE,
  getLearnersSummary,
  learnersHubTotalPages,
  listDistrictOptions,
  listGradeOptions,
  listSchoolOptions,
  listSectionOptions,
  parseLearnersHubParams,
  type LearnerHubRow,
  type LearnersHubParams,
  type LearnersHubSearchParams,
  type LearnersSummary,
} from "@/lib/admin/management";
import { AdminPage } from "@/components/admin/admin-page";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { TableSectionSkeleton } from "@/components/loading";
import { AdminLearnersList } from "@/components/admin/management/admin-learners-list";
import { exportAdminLearnersList } from "@/lib/actions/admin-list-export";
import type { ListFilterField } from "@/components/admin/management/list-filter-bar";
import {
  districtField,
  gradeField,
  learnerProgramFields,
  schoolField,
  scopeLabel,
  sectionField,
  sexField,
} from "@/components/admin/management/filter-fields";
import { LearnersStatGroup, StatGroupSkeleton, SummaryUnavailable } from "@/components/admin/management/summary-cards";
import { listKey } from "@/lib/nav/list-params";
import { parsePageSize } from "@/lib/ui/list-view-prefs";
import { ADMIN_ROUTES } from "@/lib/routes/admin";

export const dynamic = "force-dynamic";

/** Params that change the directory rows; `q` left out so typing keeps focus (see `listKey`). */
const LEARNERS_LIST_KEYS = ["page", "tab", "sort", "size", "district", "schoolId", "grade", "section", "sex", "aral", "ip"] as const;
/**
 * The stat group and its chart are division-wide (owner decision 2026-11-27):
 * the filters and tabs narrow the list only, so changing them leaves the
 * figures on screen instead of reloading them.
 */
async function LearnersGroup() {
  let summary: LearnersSummary;
  try {
    summary = await getLearnersSummary({});
  } catch (err) {
    console.error("[AdminLearnersPage] failed to load the stat group:", err);
    return <SummaryUnavailable what="learner" />;
  }
  return <LearnersStatGroup summary={summary} scope={scopeLabel({ schools: [] })} />;
}

async function directoryFilters(params: LearnersHubParams): Promise<ListFilterField[]> {
  const [districts, schools, sections] = await Promise.all([
    listDistrictOptions(),
    listSchoolOptions({ district: params.district }),
    listSectionOptions({ schoolId: params.schoolId, grade: params.grade }),
  ]);
  // One filter per column the table shows (owner decision 2026-11-28):
  // Name → sex, Grade → grade and section, School → district and school,
  // Programs → ARAL and IP, minus the program the tab already is.
  return [
    districtField(districts, params.district, ["schoolId", "section"]),
    schoolField(schools, params.schoolId, ["section"]),
    gradeField(listGradeOptions(), params.grade, ["section"]),
    sectionField(sections, params.section, { schoolId: params.schoolId, grade: params.grade }),
    sexField(params.sex),
    ...learnerProgramFields(params.tab ?? "all", { aral: params.aral, ip: params.ip }),
  ];
}

async function LearnersDirectoryBody({ params }: { params: LearnersHubParams }) {
  let rows: LearnerHubRow[] = [];
  let totalCount = 0;
  let filters: ListFilterField[] = [];
  let dbAvailable = true;
  try {
    const [page, loadedFilters] = await Promise.all([
      // No tab in the URL means the All learners tab: removed learners have their own.
      getLearnersHubPage({ ...params, tab: params.tab ?? "all" }),
      directoryFilters(params),
    ]);
    rows = page.rows;
    totalCount = page.totalCount;
    filters = loadedFilters;
  } catch (err) {
    console.error("[AdminLearnersPage] failed to load directory:", err);
    dbAvailable = false;
  }

  return (
    <>
      {!dbAvailable ? (
        <p className="mb-4 text-sm text-destructive">
          Could not load learners right now. The database may be unavailable.
        </p>
      ) : null}
      <AdminLearnersList
        rows={rows}
        filters={filters}
        basePath={ADMIN_ROUTES.learners}
        onExport={exportAdminLearnersList}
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
 * Division-wide learner hub: headline figures, the searchable directory, the
 * grade breakdown. The figures
 * and breakdowns follow the district / school filters; the directory follows
 * every filter.
 */
export default async function AdminLearnersPage({
  searchParams,
}: {
  searchParams: Promise<LearnersHubSearchParams>;
}) {
  const user = await requireUser("SUPER_ADMIN");
  const raw = await searchParams;
  const params = parseLearnersHubParams(raw, parsePageSize(raw.size, LEARNERS_HUB_PAGE_SIZE));

  return (
    <PageSlide side="parent">
      <AdminPage
        title="Learners"
        role={user.role}
        userName={user.fullName || user.email}
        hero={
          <SchoolHeadHero
            eyebrow="Management"
            eyebrowIcon={GraduationCap}
            title="Learners"
            subtitle="Every learner in the division."
          />
        }
      >
        {/* One container, the Teachers page's shape: the stat group and a chart
            (a placeholder until the owner picks what it shows), then the list. */}
        <section aria-label="Learners" className="min-w-0 space-y-4">
            <Suspense fallback={<StatGroupSkeleton variant="learners" />}>
              <LearnersGroup />
            </Suspense>
            <Suspense
              key={listKey(raw, LEARNERS_LIST_KEYS)}
              fallback={<TableSectionSkeleton rows={20} columns={5} className="border border-border/60 shadow-none" />}
            >
              <LearnersDirectoryBody params={params} />
            </Suspense>
          </section>

      </AdminPage>
    </PageSlide>
  );
}
