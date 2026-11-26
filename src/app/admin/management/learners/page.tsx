import { Suspense } from "react";
import { GraduationCap } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  getLearnersHubPage,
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
import { Surface } from "@/components/ui/surface";
import { MetricsGridSkeleton, TableSectionSkeleton } from "@/components/loading";
import { AdminLearnersList } from "@/components/admin/management/admin-learners-list";
import type { ListFilterField } from "@/components/admin/management/list-filter-bar";
import {
  districtField,
  gradeField,
  schoolField,
  scopeLabel,
  sectionField,
} from "@/components/admin/management/filter-fields";
import { LearnersStatGroup, SummaryUnavailable } from "@/components/admin/management/summary-cards";
import { listKey } from "@/lib/nav/list-params";
import { ADMIN_ROUTES } from "@/lib/routes/admin";

export const dynamic = "force-dynamic";

/** Params that change the directory rows; `q` left out so typing keeps focus (see `listKey`). */
const LEARNERS_LIST_KEYS = ["page", "tab", "district", "schoolId", "grade", "section", "aral"] as const;
/** The figures follow the district / school scope only. */
const LEARNERS_SUMMARY_KEYS = ["district", "schoolId"] as const;


async function summaryScope(params: LearnersHubParams): Promise<string> {
  const schools = params.schoolId ? await listSchoolOptions({ district: params.district }) : [];
  return scopeLabel({ district: params.district, schoolId: params.schoolId, schools });
}

async function LearnersGroup({ params }: { params: LearnersHubParams }) {
  let summary: LearnersSummary;
  let scope: string;
  try {
    [summary, scope] = await Promise.all([
      getLearnersSummary({ district: params.district, schoolId: params.schoolId }),
      summaryScope(params),
    ]);
  } catch (err) {
    console.error("[AdminLearnersPage] failed to load the stat group:", err);
    return <SummaryUnavailable what="learner" />;
  }
  return <LearnersStatGroup summary={summary} scope={scope} />;
}

async function directoryFilters(params: LearnersHubParams): Promise<ListFilterField[]> {
  const [districts, schools, sections] = await Promise.all([
    listDistrictOptions(),
    listSchoolOptions({ district: params.district }),
    listSectionOptions({ schoolId: params.schoolId, grade: params.grade }),
  ]);
  return [
    districtField(districts, params.district, ["schoolId", "section"]),
    schoolField(schools, params.schoolId, ["section"]),
    gradeField(listGradeOptions(), params.grade, ["section"]),
    sectionField(sections, params.section, { schoolId: params.schoolId, grade: params.grade }),
    // ARAL is a tab now (owner decision 2026-11-26), not a filter.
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
        list={{
          page: params.page,
          pageSize: params.pageSize,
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
  const params = parseLearnersHubParams(raw);
  const summaryKey = listKey(raw, LEARNERS_SUMMARY_KEYS);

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
            subtitle="Every learner in the division. Find a learner, or see how they break down by grade and ARAL."
          />
        }
      >
        {/* One container, the Teachers page's shape: the stat group and a chart
            (a placeholder until the owner picks what it shows), then the list. */}
        <Surface as="section" aria-label="Learners" className="min-w-0 space-y-4 rounded-lg p-3 sm:p-4">
          <Suspense key={`group-${summaryKey}`} fallback={<MetricsGridSkeleton className="mb-0" count={2} />}>
            <LearnersGroup params={params} />
          </Suspense>
          <Suspense
            key={listKey(raw, LEARNERS_LIST_KEYS)}
            fallback={<TableSectionSkeleton rows={20} columns={5} className="border border-border/60 shadow-none" />}
          >
            <LearnersDirectoryBody params={params} />
          </Suspense>
        </Surface>

      </AdminPage>
    </PageSlide>
  );
}
