import { Suspense } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { prismaFresh } from "@/lib/prisma";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView, type SchoolHeadView } from "@/lib/school-head/view";
import {
  TEACHER_LIST_SORTS,
  parseTeachersListParams,
  resolveAdvisoryFacet,
  teacherAdvisoryFacetWhere,
  teacherListOrderBy,
  teachersTotalPages,
  type TeacherAdvisoryFilter,
  type TeacherListFilter,
} from "@/lib/teachers/pagination";
import {
  TEACHER_ROSTER_STATE,
  managedTeacherSelect,
  teacherRosterScope,
  teacherTabCounts,
  toManagedRow,
} from "@/lib/teachers/roster";
import { SchoolHeadPage, schoolHeadHref } from "@/components/school-head/school-head-page";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { TEACHER_TABS, teacherWorkspaceTabs } from "@/components/school-head/workspace-tabs";
import { Callout } from "@/components/ui/callout";
import { Badge } from "@/components/ui/badge";
import {
  TeachersActiveTable,
  type ActiveTeacherRow,
  type AdvisoryGradeOption,
} from "@/components/teachers-active-table";
import { TableSectionSkeleton } from "@/components/loading";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { listKey } from "@/lib/nav/list-params";
import {
  teacherFacetWhere,
  teacherFacetsForTab,
  teacherListTabWhere,
} from "@/lib/teachers/teacher-filters";
import { SchoolHeadTeachersStatGroup } from "@/components/school-head/teachers-stat-group";

/**
 * The School Head's active-teacher roster, served by three tabs (owner
 * 2026-12-01): All teachers, ARAL tutors and Non-DepEd ARAL volunteers. The
 * two ARAL tabs replaced the separate ARAL Tutors page and narrow the same
 * active roster with the Super Admin Teachers page's tab rules
 * (`teacherListTabWhere`), so the three tabs cannot disagree about who counts.
 */
export type TeachersRosterTab = "all" | "aral" | "volunteers";

/**
 * Only the params that change which active-teacher rows are shown. `schoolId`
 * (Super Admin's view context) deliberately stays out — switching schools
 * already re-navigates to a fresh URL, and including it here would just
 * re-suspend the boundary for a param that isn't a list facet. `q` is left
 * out: search runs as you type, and a remount on each search would drop the
 * search box's focus.
 */
export const ACTIVE_TEACHERS_LIST_KEYS = [
  "page",
  "sort",
  "filter",
  "advisory",
  "grade",
  "section",
] as const;

export interface TeachersRosterSearchParams {
  schoolId?: string;
  page?: string;
  q?: string;
  filter?: string;
  advisory?: string;
  sort?: string;
  grade?: string;
  section?: string;
}

const TAB_ROUTE: Record<TeachersRosterTab, string> = {
  all: SCHOOL_HEAD_ROUTES.teachers,
  aral: SCHOOL_HEAD_ROUTES.teachersAral,
  volunteers: SCHOOL_HEAD_ROUTES.teachersVolunteers,
};

const TAB_KEY: Record<TeachersRosterTab, string> = {
  all: TEACHER_TABS.active,
  aral: TEACHER_TABS.aral,
  volunteers: TEACHER_TABS.volunteers,
};

const TAB_COUNT: Record<TeachersRosterTab, "active" | "aral" | "volunteers"> = {
  all: "active",
  aral: "aral",
  volunteers: "volunteers",
};

async function ActiveTeachersBody({
  view,
  list: rawList,
  unfilteredCount,
  tab,
}: {
  view: SchoolHeadView;
  list: ReturnType<typeof parseTeachersListParams>;
  /** The tab badge's number, reused as the row count when nothing is searched. */
  unfilteredCount: number;
  tab: TeachersRosterTab;
}) {
  const { schoolId, isSuperAdminView } = view;
  const basePath = TAB_ROUTE[tab];

  // A tab never offers a filter it already answers (volunteers never advise,
  // so that tab has no type, advisory, grade or section filter). Drop any such
  // value from the URL so a hidden filter never narrows rows unseen.
  const offer = teacherFacetsForTab(tab === "all" ? undefined : tab);
  const list = {
    ...rawList,
    filter: (rawList.filter !== "all" && offer.types.includes(rawList.filter)
      ? rawList.filter
      : "all") as TeacherListFilter,
    advisory: (offer.advisory ? rawList.advisory : "all") as TeacherAdvisoryFilter,
    grade: offer.advisory ? rawList.grade : "",
    section: offer.advisory ? rawList.section : "",
  };

  // Serves several jobs at once, which is why it replaced a pair of counts: it
  // fills the School Head's advisory picker and the Grade/Section facets, and
  // its shape answers both capacity questions below (any grade at all? any
  // adviser-free section?). Read first because the facets are validated
  // against it before the roster query runs.
  const gradeSections = await prismaFresh.gradeLevel.findMany({
    where: { schoolId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      type: true,
      sections: {
        where: { deletedAt: null },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          adviser: { select: { id: true, fullName: true } },
        },
      },
    },
  });

  const gradesWithSections = gradeSections.filter((g) => g.sections.length > 0);
  const facet = resolveAdvisoryFacet(gradesWithSections, list.grade, list.section);
  const facetWhere = teacherAdvisoryFacetWhere(schoolId, facet);

  const kindWhere = teacherFacetWhere({
    teacherType: list.filter === "all" ? undefined : list.filter,
    advisory: list.advisory === "all" ? undefined : list.advisory,
  });
  const tabWhere = teacherListTabWhere(tab);
  const narrowed = list.filter !== "all" || list.advisory !== "all";

  const and: Prisma.UserWhereInput[] = [
    ...(tabWhere ? [tabWhere] : []),
    ...(facetWhere ? [facetWhere] : []),
    ...kindWhere,
  ];

  const activeWhere: Prisma.UserWhereInput = {
    ...teacherRosterScope(schoolId),
    ...TEACHER_ROSTER_STATE.active,
    ...(and.length > 0 ? { AND: and } : {}),
    ...(list.q
      ? {
          OR: [
            { fullName: { contains: list.q, mode: "insensitive" } },
            { email: { contains: list.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [activeTeachers, searchCount] = await Promise.all([
    prismaFresh.user.findMany({
      where: activeWhere,
      select: managedTeacherSelect,
      orderBy: teacherListOrderBy(list.sort),
      skip: list.skip,
      take: list.take,
    }),
    // The tab badge is unfiltered. Count again whenever search, a roster
    // filter or a grade/section facet narrows the rows shown on this page.
    list.q || narrowed || facetWhere
      ? prismaFresh.user.count({ where: activeWhere })
      : null,
  ]);

  const activeCount = searchCount ?? unfilteredCount;

  const gradeFacetOptions = gradesWithSections.map((g) => ({
    id: g.id,
    label: GRADE_LEVEL_LABELS[g.type] ?? g.type,
    sections: g.sections.map((s) => ({ id: s.id, name: s.name })),
  }));

  const advisoryOptions: AdvisoryGradeOption[] = gradeSections
    // A grade with no sections would render an empty <optgroup>.
    .filter((g) => g.sections.length > 0)
    .map((g) => ({
      gradeLabel: GRADE_LEVEL_LABELS[g.type] ?? g.type,
      sections: g.sections.map((s) => ({
        id: s.id,
        name: s.name,
        adviserId: s.adviser?.id ?? null,
        adviserName: s.adviser?.fullName ?? null,
      })),
    }));

  const gradeLevelCount = gradeSections.length;
  // Every "Grade · Section" with no adviser — a new section, one a School Head
  // set to Unassigned, or one a removed teacher left behind. Listed by name so
  // the head sees exactly which classes are waiting for someone.
  const unassignedSections = gradeSections.flatMap((g) =>
    g.sections
      .filter((s) => s.adviser === null)
      .map((s) => ({
        id: s.id,
        label: `${GRADE_LEVEL_LABELS[g.type] ?? g.type} · ${s.name}`,
      }))
  );
  const freeSectionCount = unassignedSections.length;

  const activeRows: ActiveTeacherRow[] = activeTeachers.map(toManagedRow);

  const gradeLevelsHref = schoolHeadHref(view, SCHOOL_HEAD_ROUTES.schoolGradeLevels);

  return (
    <>
      {/* Both notices are about advisory capacity, so they sit on the All
          teachers tab only: it is the one panel where the shortage stops you
          from finishing something. */}
      {tab !== "all" ? null : gradeLevelCount === 0 ? (
        <Callout title="No grade levels yet">
          Teachers cannot finish profiling until this school has grade levels and
          sections to choose from. Add them in{" "}
          <Link href={gradeLevelsHref} className="font-medium underline">
            Grade levels
          </Link>
          .
        </Callout>
      ) : freeSectionCount === 0 ? (
        <Callout title="Every section already has an adviser">
          New teachers will have nothing to choose during profiling. Add more
          sections in{" "}
          <Link href={gradeLevelsHref} className="font-medium underline">
            Grade levels
          </Link>
          , or set a sitting adviser to Unassigned to free one up.
        </Callout>
      ) : (
        <Callout
          variant="info"
          title={`${freeSectionCount} ${freeSectionCount === 1 ? "section has" : "sections have"} no adviser — Unassigned`}
        >
          <ul className="flex flex-wrap gap-1.5" aria-label="Sections without an adviser">
            {unassignedSections.map((s) => (
              <li key={s.id}>
                <Badge variant="outline" className="font-normal">
                  {s.label}
                </Badge>
              </li>
            ))}
          </ul>
          {!isSuperAdminView ? (
            <p className="mt-2">
              Assign one to a teacher with the Grade &amp; section picker below.
            </p>
          ) : null}
        </Callout>
      )}

      <TeachersActiveTable
        rows={activeRows}
        readOnly={isSuperAdminView}
        // Withheld in the Super Admin view: the table is already read-only there,
        // and an advisory belongs to the school's own head to decide.
        advisoryOptions={isSuperAdminView ? undefined : advisoryOptions}
        list={{
          page: list.page,
          totalPages: teachersTotalPages(activeCount, list.pageSize),
          totalCount: activeCount,
          q: list.q,
          filter: list.filter,
          advisory: list.advisory,
          grade: facet.gradeId ?? "",
          section: facet.sectionId ?? "",
          gradeOptions: offer.advisory ? gradeFacetOptions : undefined,
          typeOptions: offer.types,
          advisoryFacet: offer.advisory,
          basePath,
          sort: list.sort,
          sortOptions: TEACHER_LIST_SORTS.options,
          searchParams: {
            schoolId: isSuperAdminView ? schoolId : undefined,
            q: list.q || undefined,
            filter: list.filter === "all" ? undefined : list.filter,
            advisory: list.advisory === "all" ? undefined : list.advisory,
            grade: facet.gradeId ?? undefined,
            section: facet.sectionId ?? undefined,
            // Default sort stays out of the URL (clean links); every other
            // sort must survive paging, filtering and search — see
            // pushListQuery/LearnerPagination, which both rebuild the URL
            // from this bag alone.
            sort: list.sort === "alphabetical" ? undefined : list.sort,
          },
        }}
      />
    </>
  );
}

/** One of the three active-roster tabs, frame and all. */
export async function SchoolHeadTeachersRosterPage({
  params,
  tab,
}: {
  params: TeachersRosterSearchParams;
  tab: TeachersRosterTab;
}) {
  const { view } = await resolveSchoolHeadView(params.schoolId, TAB_ROUTE[tab]);

  const list = parseTeachersListParams(params);
  // Awaited outside the Suspense boundary because the tab bar renders above it:
  // the badges paint with the frame, and only the roster itself streams.
  const counts = await teacherTabCounts(view.schoolId);

  return (
    <SchoolHeadPage
      title="Teachers"
      view={view}
      callout={<SchoolHeadTeachersStatGroup view={view} />}
      tabs={teacherWorkspaceTabs(counts)}
      activeTab={TAB_KEY[tab]}
      hero={
        <SchoolHeadHero
          eyebrow="Staff"
          eyebrowIcon={Users}
          title="Teachers"
          subtitle="Everyone who can sign in here."
        />
      }
    >
      <Suspense
        key={listKey({ ...params }, ACTIVE_TEACHERS_LIST_KEYS)}
        fallback={<TableSectionSkeleton rows={8} columns={7} />}
      >
        <ActiveTeachersBody
          view={view}
          list={list}
          unfilteredCount={counts[TAB_COUNT[tab]]}
          tab={tab}
        />
      </Suspense>
    </SchoolHeadPage>
  );
}
