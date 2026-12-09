import { Suspense, cache } from "react";
import { Building2 } from "lucide-react";
import type { AdminScope, SummaryScope } from "@/lib/auth/admin-scope";
import { isDemoVisible } from "@/lib/demo/session";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { facetParamsFromSearch, getSummaryFacet } from "@/lib/summary/facets";
import { SUMMARY_FACET_META } from "@/lib/summary/facet-meta";
import { resolveScopeSchools } from "@/lib/summary/scope-schools";
import {
  COMPLIANCE_FLAG_FILTER_IDS,
  COMPLIANCE_FLAG_FILTER_LABELS,
  filterComplianceResult,
  parseComplianceFlagParam,
} from "@/lib/summary/shape/compliance";
import {
  isPastMonth,
  monthKeyOf,
  shiftMonth,
} from "@/lib/summary/shape/months";
import { pageDistrictSection } from "@/lib/summary/shape/district-page";
import {
  pageSchoolSection,
  readSchoolQuery,
  readSchoolTableParams,
} from "@/lib/summary/shape/school-page";
import {
  DEFAULT_SUMMARY_LEVEL,
  type FacetResult,
  type SummaryFacetId,
  type SummaryLevel,
  type SummarySection,
} from "@/lib/summary/types";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Surface } from "@/components/ui/surface";
import { ListNavigationProvider } from "@/legacy/components/nav/list-navigation";
import { ListBusyRegion } from "@/legacy/components/loading/list-busy-region";
import { SummaryScopeBar } from "@/legacy/components/summary/summary-scope-bar";
import { SummarySchoolSearch } from "@/legacy/components/summary/summary-school-search";
import type { SchoolPaging } from "@/components/summary/summary-school-paging";
import { SummaryParamControls } from "@/legacy/components/summary/summary-param-controls";
import {
  SummaryExportMenu,
  type SummaryExportRequest,
} from "@/legacy/components/summary/summary-export-menu";
import { SummarySectionCard } from "@/legacy/components/summary/summary-section-card";
import { SummaryListCard } from "@/legacy/components/summary/summary-list-card";
import { SummaryNotes } from "@/components/summary/summary-notes";
import { FullCompliancePanel } from "@/legacy/components/summary/full-compliance-panel";
import {
  SummaryPeriodBarSkeleton,
  SummaryResultsSkeleton,
} from "@/legacy/components/summary/summary-skeleton";
import { SummaryBackLink } from "@/legacy/components/summary/summary-facet-index";
import { resolvePageSummaryScope } from "@/components/summary/resolve-page-scope";
import { formatComputedAt, formatCount } from "@/components/summary/summary-format";
import {
  flattenSearchParams,
  sectionAnchorId,
  withoutListParams,
  type FlatSearchParams,
} from "@/components/summary/summary-href";

const MONTH_OPTION_COUNT = 24;

function monthOptions(): string[] {
  const current = monthKeyOf(formatLocalDateKey(schoolToday()));
  return Array.from({ length: MONTH_OPTION_COUNT }, (_, i) =>
    shiftMonth(current, -i),
  );
}

const DISTRICT_PORTAL_LEVELS: readonly SummaryLevel[] = ["school", "overall"];
/** Full compliance is a list of schools: no overall or by-district figures. */
const SCHOOL_ONLY_LEVELS: readonly SummaryLevel[] = ["school"];

function levelOf(flat: FlatSearchParams): SummaryLevel {
  return flat.level === "overall" ||
    flat.level === "district" ||
    flat.level === "school"
    ? flat.level
    : DEFAULT_SUMMARY_LEVEL;
}

/**
 * Mirrors the cache rule in `lib/summary/facets.ts` (`periodEnd` + `isPastMonth`):
 * a period ending before the current month is cached for an hour, else 5 minutes.
 */
function isPastPeriod(params: FacetResult["params"]): boolean {
  const { month, from, to } = params;
  const end = month ?? (from && to ? (from <= to ? to : from) : null);
  return end !== null && isPastMonth(end, formatLocalDateKey(schoolToday()));
}

/**
 * The toolbar's period strip and the results below it stream behind separate
 * boundaries but read one facet result: `cache` makes that one load per
 * request. Both callers pass the very same `scope` and `searchParams` objects.
 */
const loadFacetResult = cache(
  async (
    facetId: SummaryFacetId,
    scope: SummaryScope,
    searchParams: Record<string, string | string[] | undefined>,
  ): Promise<FacetResult | null> => {
    const facet = getSummaryFacet(facetId);
    if (!facet) return null;
    return facet.load(scope, facetParamsFromSearch(facet, searchParams));
  },
);

export type SummaryFacetViewProps = {
  facetId: SummaryFacetId;
  adminScope: AdminScope;
  searchParams: Record<string, string | string[] | undefined>;
  /** `/district/summary` or `/admin/monitoring/division-summary`; the facet id is appended. */
  basePath: string;
  userId: string;
};

/**
 * One summary facet at three levels (spec 3.6). The scope is narrowed and a
 * requested school checked here, before anything is read; the facet's figures
 * then stream in behind a skeleton so the toolbar paints at once.
 */
export async function SummaryFacetView({
  facetId,
  adminScope,
  searchParams,
  basePath,
  userId,
}: SummaryFacetViewProps) {
  const flat = flattenSearchParams(searchParams);
  const facetPath = `${basePath}/${facetId}`;
  const page = await resolvePageSummaryScope(
    adminScope,
    { district: flat.district, schoolId: flat.schoolId },
    { route: `${basePath}/[facet]`, userId },
  );

  const noDistrictsAssigned =
    adminScope.kind === "districts" && adminScope.districts.length === 0;
  if (!noDistrictsAssigned) {
    // Start the figures now so they load alongside the school list. The
    // Suspense child awaiting the same cached promise reports a failure through
    // the error boundary; this handler only stops an unhandled rejection here.
    loadFacetResult(facetId, page.scope, searchParams).catch(() => {});
  }

  const schools = await resolveScopeSchools(adminScope, await isDemoVisible());
  const districts =
    adminScope.kind === "districts"
      ? [...adminScope.districts]
      : [
          ...new Set(
            schools
              .map((s) => s.district)
              .filter((d): d is string => d !== null),
          ),
        ].sort();

  if (noDistrictsAssigned) {
    return (
      <EmptyState
        icon={Building2}
        title="No districts assigned yet"
        description="Your account has no district assigned, so there are no schools to summarize. Ask the division office to assign your districts."
      />
    );
  }

  // A district admin's own summary: overall and by school only (the district
  // facet page strips `level=district` before this renders). The District
  // filter stays only for an admin with more than one district.
  const districtPortal = adminScope.kind === "districts";
  const level = levelOf(flat);
  // Search, sort and paging stay out of both Suspense keys: the period bar does
  // not depend on them, and the tables must stay mounted (dimmed by their own
  // frame) while a sort or page change loads, instead of showing the fallback.
  const periodKey = JSON.stringify(withoutListParams(flat));
  const scopeLabel = page.school?.name ?? page.district;
  // Full compliance pages its directory itself and has its own status filter.
  const showSchoolSearch =
    level === "school" && page.school === null && facetId !== "full-compliance";
  const showDistrictSearch =
    level === "district" && !flat.district && !flat.schoolId;

  return (
    <ListNavigationProvider>
      <div className="min-w-0 space-y-4">
        <SummaryBackLink basePath={basePath} />

        <Surface
          as="section"
          aria-label="Summary filters"
          className="min-w-0 rounded-lg"
        >
          <div className="p-3 sm:p-4 lg:px-5">
            <SummaryScopeBar
              basePath={facetPath}
              searchParams={flat}
              level={level}
              district={page.district}
              schoolId={page.school?.id ?? null}
              districts={districts}
              schools={schools.map((s) => ({
                id: s.id,
                name: s.name,
                schoolIdCode: s.schoolIdCode,
                district: s.district,
              }))}
              allDistrictsLabel={
                adminScope.kind === "districts"
                  ? "All my districts"
                  : "All districts"
              }
              levels={
                facetId === "full-compliance"
                  ? SCHOOL_ONLY_LEVELS
                  : districtPortal
                    ? DISTRICT_PORTAL_LEVELS
                    : undefined
              }
              showDistrictFilter={!districtPortal || districts.length > 1}
              flag={
                facetId === "compliance"
                  ? parseComplianceFlagParam(flat.flag)
                  : undefined
              }
              flagOptions={
                facetId === "compliance"
                  ? COMPLIANCE_FLAG_FILTER_IDS.map((id) => ({
                      id,
                      label: COMPLIANCE_FLAG_FILTER_LABELS[id],
                    }))
                  : undefined
              }
            />
          </div>
          <div className="border-t border-border/60 p-3 sm:p-4 lg:px-5">
            <Suspense key={periodKey} fallback={<SummaryPeriodBarSkeleton />}>
              <SummaryPeriodBar
                facetId={facetId}
                scope={page.scope}
                scopeLabel={scopeLabel}
                searchParams={searchParams}
                flat={flat}
                facetPath={facetPath}
              />
            </Suspense>
          </div>
        </Surface>

        {showSchoolSearch ? (
          <SummarySchoolSearch
            basePath={facetPath}
            searchParams={flat}
            query={readSchoolQuery(flat)}
          />
        ) : null}
        {showDistrictSearch ? (
          <SummarySchoolSearch
            basePath={facetPath}
            searchParams={flat}
            query={readSchoolQuery(flat)}
            unit="districts"
          />
        ) : null}

        <ListBusyRegion
          label="summary figures"
          skeleton={<SummaryResultsSkeleton />}
        >
          <Suspense key={periodKey} fallback={<SummaryResultsSkeleton />}>
            <SummaryFacetResults
              facetId={facetId}
              scope={page.scope}
              searchParams={searchParams}
              facetPath={facetPath}
              schoolCodes={schools.map((s) => [s.id, s.schoolIdCode] as const)}
            />
          </Suspense>
        </ListBusyRegion>
      </div>
    </ListNavigationProvider>
  );
}

function exportRequest(
  result: FacetResult,
  flat: FlatSearchParams,
): SummaryExportRequest {
  const p = result.params;
  const req: SummaryExportRequest = { level: result.level };
  if (flat.district) req.district = flat.district;
  if (flat.schoolId) req.schoolId = flat.schoolId;
  if (p.month) req.month = p.month;
  if (p.from) req.from = p.from;
  if (p.to) req.to = p.to;
  if (p.schoolYearLabel) req.schoolYearLabel = p.schoolYearLabel;
  if (p.term) req.term = p.term;
  if (result.facetId === "compliance") {
    const flagFilter = parseComplianceFlagParam(flat.flag);
    if (flagFilter) req.flag = flagFilter;
  }
  return req;
}

/** What the figures cover, the facet's own period controls, and Export. */
async function SummaryPeriodBar({
  facetId,
  scope,
  scopeLabel,
  searchParams,
  flat,
  facetPath,
}: {
  facetId: SummaryFacetId;
  /** Already narrowed by `resolvePageSummaryScope` (a school passed `loadSchoolInScope`). */
  scope: SummaryScope;
  scopeLabel: string | null;
  searchParams: Record<string, string | string[] | undefined>;
  flat: FlatSearchParams;
  facetPath: string;
}) {
  const result = await loadFacetResult(facetId, scope, searchParams);
  if (!result) return null;
  const meta = SUMMARY_FACET_META[facetId];
  const time = formatComputedAt(result.computedAt);
  const schoolWord = result.schoolCount === 1 ? "school" : "schools";

  return (
    <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0 space-y-3">
        <div>
          <p className="font-semibold text-foreground">{result.subtitle}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {scopeLabel ? `${scopeLabel} · ` : ""}
            {formatCount(result.schoolCount)} {schoolWord}
            {time
              ? ` · Figures as of ${time} (refreshed ${isPastPeriod(result.params) ? "every hour" : "every 5 minutes"})`
              : ""}
          </p>
        </div>
        <SummaryParamControls
          basePath={facetPath}
          searchParams={flat}
          kinds={meta.paramKinds}
          params={result.params}
          monthOptions={monthOptions()}
          schoolYearLabels={result.options?.schoolYearLabels}
        />
      </div>
      <div className="shrink-0">
        <SummaryExportMenu
          facetId={facetId}
          request={exportRequest(result, flat)}
        />
      </div>
    </div>
  );
}

const JUMP_LINK =
  "inline-flex min-h-10 max-w-full items-center rounded-full border border-border/80 bg-card px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:min-h-8";

async function SummaryFacetResults({
  facetId,
  scope,
  searchParams,
  facetPath,
  schoolCodes,
}: {
  facetId: SummaryFacetId;
  scope: SummaryScope;
  searchParams: Record<string, string | string[] | undefined>;
  facetPath: string;
  /** `[schoolId, schoolIdCode]` for every school in view, so the search can match IDs. */
  schoolCodes: readonly (readonly [string, string])[];
}) {
  const loaded = await loadFacetResult(facetId, scope, searchParams);
  if (!loaded) return null;
  const flat = flattenSearchParams(searchParams);
  const result =
    facetId === "compliance"
      ? filterComplianceResult(loaded, parseComplianceFlagParam(flat.flag))
      : loaded;

  // Every school's rows in every table made a multi-MB page; show one page of
  // schools per table. The loaded result stays whole (and cached whole).
  const paged = result.level === "school" && result.schoolCount > 1;
  const query = readSchoolQuery(flat);
  const codes = new Map(schoolCodes);
  // By district: every district's per-grade rows made a ~1 MB page per table,
  // so show DISTRICT_PAGE_SIZE districts at a time, grade rows kept under theirs.
  const districtPaged =
    result.level === "district" && !flat.district && !flat.schoolId;
  const pageOf = (section: SummarySection): SchoolPaging | undefined => {
    if (districtPaged) {
      const params = readSchoolTableParams(flat, section.id);
      return {
        basePath: facetPath,
        searchParams: flat,
        query,
        params,
        page: pageDistrictSection(section, { query, params }),
      };
    }
    if (!paged) return undefined;
    const params = readSchoolTableParams(flat, section.id);
    return {
      basePath: facetPath,
      searchParams: flat,
      query,
      params,
      page: pageSchoolSection(section, { query, params, schoolCodes: codes }),
    };
  };

  return (
    <div className="min-w-0 space-y-4">
      <SummaryNotes notes={result.notes} gaps={result.gaps} />

      {result.schoolCount === 0 ? (
        <EmptyState
          icon={Building2}
          title="No schools in this scope"
          description="There are no schools to summarize for the district or school you chose."
        />
      ) : result.fullCompliance ? (
        <FullCompliancePanel view={result.fullCompliance} />
      ) : (
        <>
          {result.sections.length + result.lists.length > 3 ? (
            <nav aria-label="On this page" className="min-w-0">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                On this page
              </p>
              <ul className="flex flex-wrap gap-2">
                {result.sections.map((s) => (
                  <li key={s.id} className="min-w-0 max-w-full">
                    <a href={`#${sectionAnchorId(s.id)}`} className={JUMP_LINK}>
                      <span className="truncate" title={s.title}>
                        {s.title}
                      </span>
                    </a>
                  </li>
                ))}
                {result.lists.map((l) => (
                  <li key={l.id} className="min-w-0 max-w-full">
                    <a
                      href={`#${sectionAnchorId(`list-${l.id}`)}`}
                      className={JUMP_LINK}
                    >
                      <span className="truncate" title={l.title}>
                        {l.title}
                      </span>
                      <span className="ml-1.5 tabular-nums">
                        ({l.rows.length})
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}

          {result.sections.length === 0 ? (
            <EmptyState
              title="Nothing recorded yet"
              description="No figures exist for this summary in the chosen scope and period."
            />
          ) : (
            result.sections.map((section) => (
              <SummarySectionCard
                key={section.id}
                section={section}
                level={result.level}
                paging={pageOf(section)}
              />
            ))
          )}

          {result.lists.length > 0 ? (
            <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
              {result.lists.map((list) => (
                <SummaryListCard key={list.id} list={list} />
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
