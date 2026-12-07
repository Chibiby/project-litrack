import "server-only";
import type { GradeLevelType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cachedQuery } from "@/lib/cache/unstable";
import { adminAccounts, adminDashboard, schoolsList } from "@/lib/cache/tags";
import { adminPopulationScope, getAdminIpAndAdvisoryMetrics, getAdminMetricCounts } from "@/lib/dashboard/aggregates";
import { ACTIVE_ENROLLED_LEARNER } from "@/lib/learners/population";
import { IP_ETHNICITIES, isIpLearner } from "@/lib/ip/ethnicity";
import { formatPercent, summarizeIpRows } from "@/lib/dashboard/ip-metrics";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { ARAL_VOLUNTEER_DESIGNATION } from "@/lib/validators/profile.schema";
import { formatListingNameFromRecord } from "@/lib/names";
import { schoolWhereForScope } from "@/lib/auth/admin-scope";
import { teacherFacetWhere, teacherListTabWhere, type TeacherFacets } from "@/lib/teachers/teacher-filters";
import {
  LEARNER_HUB_SORTS,
  learnerProgramFilters,
  parseLearnerListTab,
  type LearnerHubSort,
  type LearnerListTab,
} from "@/lib/learners/learner-list-tabs";
import { assertOrderByCoversOptions } from "@/lib/sort/registry";
import {
  ACCOUNTS_PAGE_SIZE,
  ACCOUNT_GRADE_VALUES,
  accountsListOrderBy,
  accountsWhere,
  cleanFilterId,
  cleanFilterText,
  getAccountsPage,
  parseAccountsParams,
  type AccountRow,
  type AccountsParams,
} from "@/lib/admin/accounts";

/**
 * Super Admin "Management" read models: Teachers, School Heads, District
 * Admins, Schools and the division-wide Learners hub.
 *
 * Every function here is cross-tenant by design. Callers are pages that have
 * already run `requireUser("SUPER_ADMIN")`; nothing here may be reached from a
 * School Head or Teacher surface. There is deliberately no `schoolId` scoping to
 * apply — `schoolId` below is a Super Admin's *filter*, never an authorization
 * input.
 *
 * Query-cost rules (about 58k learners, 333 schools): counts come from
 * `groupBy`/`count`, never from loading rows; lists are server-paginated with
 * `skip`/`take` and a stable `id` tiebreaker; no per-row query anywhere.
 *
 * Demo tenant: never listed, counted or offered here, demo session or not
 * (owner decision 2026-11-27). It belongs to Page Test Lab and the demo
 * accounts' own pages. A district admin's fence still decides it for the demo
 * district admin (`districtFence`).
 */

// ─── Shared helpers ─────────────────────────────────────────────────────────

/** Compact JSON key part — collision-proof for free-text filter values. */
function keyOf(value: unknown): string {
  return JSON.stringify(value);
}

/**
 * A district admin's tenancy fence, as a school filter: only live schools in
 * `districts` (the demo district yields demo schools only, a real district
 * never does). `undefined` means no fence (the division). An empty list
 * matches no school at all, so a district admin with no assignment sees
 * nothing rather than everything.
 */
function districtFence(districts: readonly string[] | undefined): Prisma.SchoolWhereInput | null {
  return districts ? schoolWhereForScope({ kind: "districts", districts }) : null;
}

/** The fence as a cache-key part: sorted, so the same districts share one entry. */
function fenceKey(districts: readonly string[] | undefined): readonly string[] | null {
  return districts ? [...districts].sort() : null;
}

// ─── Teachers / School Heads / District Admins: params + pages ──────────────

/** Raw search params the three people pages accept. All optional, all strings. */
export type PeopleSearchParams = {
  page?: string;
  /** Search: name, email, username, school name or School ID. */
  q?: string;
  schoolId?: string;
  /** `GradeLevelType` — Teachers only (ignored for the other two). */
  grade?: string;
  /** `Section.id` — Teachers only (ignored for the other two). */
  section?: string;
  district?: string;
  sort?: string;
  /** Teachers only: advisory, teacher type and status filters (see teacher-filters). */
  advisory?: string;
  type?: string;
  status?: string;
  /** Teachers only: the table's tab (see `TEACHER_LIST_TABS`). */
  tab?: string;
  /** Rows per page (`PAGE_SIZE_OPTIONS`); read by the page, not the parser. */
  size?: string;
};

/**
 * Teachers list params. Invalid values are dropped, never thrown: unknown
 * `grade`, over-long `section` / `district`, non-positive `page`.
 */
export function parseTeachersParams(
  searchParams: PeopleSearchParams,
  pageSize: number = ACCOUNTS_PAGE_SIZE
): AccountsParams {
  return parseAccountsParams({ ...searchParams, role: "TEACHER" }, pageSize);
}

/** School Heads list params: `q`, `district`, `schoolId` (grade/section dropped). */
export function parseSchoolHeadsParams(
  searchParams: PeopleSearchParams,
  pageSize: number = ACCOUNTS_PAGE_SIZE
): AccountsParams {
  return parseAccountsParams(
    { ...searchParams, role: "SCHOOL_HEAD", grade: undefined, section: undefined },
    pageSize
  );
}

/**
 * District Admins list params: `q`, `district` only. `schoolId` is dropped on
 * purpose — a District Admin has no school, so it would match nothing.
 */
export function parseDistrictAdminsParams(
  searchParams: PeopleSearchParams,
  pageSize: number = ACCOUNTS_PAGE_SIZE
): AccountsParams {
  return parseAccountsParams(
    {
      ...searchParams,
      role: "DISTRICT_ADMIN",
      schoolId: undefined,
      grade: undefined,
      section: undefined,
    },
    pageSize
  );
}

type PeoplePage = { rows: AccountRow[]; totalCount: number };

/**
 * The role is forced here, not trusted from `params`, so a page cannot be
 * tricked into listing another role's credential controls by a hand-edited
 * `?role=`. At most 4 Prisma calls, see `getAccountsPage`.
 */
export function getTeachersPage(params: AccountsParams): Promise<PeoplePage> {
  return getAccountsPage({ ...params, role: "TEACHER" });
}

export function getSchoolHeadsPage(params: AccountsParams): Promise<PeoplePage> {
  return getAccountsPage({
    ...params,
    role: "SCHOOL_HEAD",
    grade: undefined,
    section: undefined,
  });
}

export function getDistrictAdminsPage(params: AccountsParams): Promise<PeoplePage> {
  return getAccountsPage({
    ...params,
    role: "DISTRICT_ADMIN",
    schoolId: undefined,
    grade: undefined,
    section: undefined,
  });
}

// ─── Filter-option loaders ──────────────────────────────────────────────────

export type DistrictOption = { district: string; schools: number };

/**
 * Every district that has at least one live school, alphabetical, with its
 * school count. `School.district` is a free-text column (there is no District
 * table), so this is the only source of "the districts".
 */
export function listDistrictOptions(): Promise<DistrictOption[]> {
  return cachedQuery(
    async () => {
      const groups = await prisma.school.groupBy({
        by: ["district"],
        where: { deletedAt: null, isDemo: false, district: { not: null } },
        _count: { _all: true },
      });
      return groups
        .flatMap((g) => (g.district ? [{ district: g.district, schools: g._count._all }] : []))
        .sort((a, b) => a.district.localeCompare(b.district));
    },
    { keyParts: ["admin-district-options", "no-demo"], tags: [schoolsList], profile: "reference" }
  );
}

export type SchoolOption = {
  id: string;
  name: string;
  schoolIdCode: string;
  district: string | null;
};

/** Live schools for a school dropdown, name order; optionally one district only. */
export function listSchoolOptions(opts: { district?: string } = {}): Promise<SchoolOption[]> {
  const district = cleanFilterText(opts.district);
  return cachedQuery(
    () =>
      prisma.school.findMany({
        where: { deletedAt: null, isDemo: false, ...(district ? { district } : {}) },
        select: { id: true, name: true, schoolIdCode: true, district: true },
        orderBy: [{ name: "asc" }, { id: "asc" }],
      }),
    {
      keyParts: ["admin-school-options", "no-demo", keyOf({ district })],
      tags: [schoolsList],
      profile: "reference",
    }
  );
}

export type GradeOption = { value: GradeLevelType; label: string };

/** The 13 gradeable levels in teaching order. `FLOATING` is an advisory mode, not a grade. */
export function listGradeOptions(): GradeOption[] {
  return ACCOUNT_GRADE_VALUES.map((value) => ({
    value,
    label: GRADE_LEVEL_LABELS[value] ?? value,
  }));
}

export type SectionOption = {
  id: string;
  name: string;
  grade: GradeLevelType;
  gradeLabel: string;
};

/**
 * Live sections of one school, optionally narrowed to a grade. A section only
 * makes sense inside a school, so no `schoolId` returns an empty list rather
 * than every section in the division. Not cached: one school's sections are a
 * handful of rows and an admin who just added one expects to see it.
 */
export async function listSectionOptions(opts: {
  schoolId?: string;
  grade?: string;
}): Promise<SectionOption[]> {
  const schoolId = cleanFilterId(opts.schoolId);
  if (!schoolId) return [];
  const grade = ACCOUNT_GRADE_VALUES.find((g) => g === opts.grade);
  const sections = await prisma.section.findMany({
    where: {
      schoolId,
      deletedAt: null,
      gradeLevel: { deletedAt: null, ...(grade ? { type: grade } : {}) },
    },
    select: { id: true, name: true, gradeLevel: { select: { type: true } } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 300,
  });
  return sections
    .map((s) => ({
      id: s.id,
      name: s.name,
      grade: s.gradeLevel.type,
      gradeLabel: GRADE_LEVEL_LABELS[s.gradeLevel.type] ?? s.gradeLevel.type,
    }))
    .sort(
      (a, b) =>
        ACCOUNT_GRADE_VALUES.indexOf(a.grade) - ACCOUNT_GRADE_VALUES.indexOf(b.grade) ||
        a.name.localeCompare(b.name)
    );
}
// ─── Summaries: Teachers / School Heads / District Admins / Schools ─────────
//
// Every card here is defined to agree with the Super Admin dashboard
// (`getAdminMetricCounts`, `getAdminIpAndAdvisoryMetrics`):
//  - the demo school is scoped by `adminPopulationScope`, the same helper the
//    dashboard uses;
//  - the where clauses are the dashboard's own (deliberately NOT
//    `accountsWhere`, which also hides users of soft-deleted schools — the
//    dashboard does not);
//  - with no filter set, the matching cards are read straight from the
//    dashboard's own cached functions, so both pages read the same cache entry.
// With a filter the same definitions are re-run plus the filter.
// The summaries ignore `q`: cards describe the filtered scope, not a search.

/** Filters the people summaries honour — a subset of the list's `AccountsParams`. */
export type PeopleSummaryFilter = Partial<
  Pick<AccountsParams, "district" | "schoolId" | "grade" | "section" | "facets">
>;

/**
 * Dashboard-style filter for TEACHER / SCHOOL_HEAD users: live accounts of the
 * role, demo school scoped like the dashboard, plus the optional filters.
 */
function peopleBase(
  role: "TEACHER" | "SCHOOL_HEAD",
  f: {
    district?: string;
    schoolId?: string;
    grade?: GradeLevelType;
    section?: string;
    districts?: readonly string[];
    facets?: TeacherFacets;
  },
  demoVisible: boolean
): Prisma.UserWhereInput {
  const { viaSchool } = adminPopulationScope(demoVisible);
  const and: Prisma.UserWhereInput[] = [{ role, deletedAt: null }, viaSchool];
  const fence = districtFence(f.districts);
  if (fence) and.push({ school: fence });
  if (f.district) and.push({ school: { district: f.district } });
  if (f.schoolId) and.push({ schoolId: f.schoolId });
  if (f.grade || f.section) {
    and.push({
      advisorySections: {
        some: {
          deletedAt: null,
          ...(f.section ? { id: f.section } : {}),
          ...(f.grade ? { gradeLevel: { type: f.grade, deletedAt: null } } : {}),
        },
      },
    });
  }
  if (f.facets) and.push(...teacherFacetWhere(f.facets));
  return { AND: and };
}

export type TeachersSummary = {
  /** Every live teacher in scope, whatever their status (pending, rejected, off, on). */
  total: number;
  /**
   * Live teachers with `isActive = true` — the dashboard's "Teachers" card
   * (`teacherCount`). Unfiltered, this is that number itself.
   */
  activeTeachers: number;
  /** Approved (or legacy, no status) and switched on. Pending teachers are not on, so this is at most `activeTeachers`. */
  active: number;
  /** Not pending/rejected, and switched off. */
  inactive: number;
  /**
   * `approvalStatus = PENDING` — the dashboard's `pendingTeacherApprovals`.
   * Unfiltered, this is that number itself.
   */
  pendingApproval: number;
  rejected: number;
  /** Advisory mode MULTI_GRADE — shown to users as "multi-advisory". */
  multiAdvisory: number;
  /** Advisory mode FLOATING — no advisory section. */
  floating: number;
  /**
   * Active (`isActive`) teachers who are not Non-DepEd ARAL Volunteers:
   * `activeTeachers - aralVolunteers`. Same DepEd / volunteer rule as
   * `classifyAralTeacher`; a blank designation counts as DepEd here.
   */
  depedTeachers: number;
  /** `depedAralTutors + aralVolunteers`: DepEd teachers who tutor, plus every volunteer, tutoring or not. */
  allAralTutors: number;
  /** Actively enrolled learners at the schools in scope (school filters only; grade, section and facets do not narrow it). */
  learners: number;
  /** Live ARAL learners whose tutor counts in `depedAralTutors`. */
  aralLearnersOfDepedTutors: number;
  /** Live ARAL learners whose tutor counts in `aralVolunteers`. */
  aralLearnersOfVolunteers: number;
  /** Active, approved DepEd teachers who tutor at least one live ARAL learner. */
  depedAralTutors: number;
  /** Active Non-DepEd ARAL Volunteers (employment type NON_DEPED, or the volunteer designation with no employment type). */
  aralVolunteers: number;
};

/** Non-DepEd ARAL Volunteer, by `classifyAralTeacher`'s rule: employment type wins, else the designation. */
const VOLUNTEER: Prisma.UserWhereInput = {
  teacherProfile: {
    OR: [
      { employmentType: "NON_DEPED" },
      { employmentType: null, designation: ARAL_VOLUNTEER_DESIGNATION },
    ],
  },
};

/** Tutors at least one live, un-archived ARAL learner. */
const TUTORS_ARAL: Prisma.UserWhereInput = {
  aralLearners: { some: { deletedAt: null, archivedAt: null, isAralLearner: true } },
};

/**
 * Three Prisma calls (cached, tag `adminAccounts`, 60s) plus, when unfiltered,
 * the dashboard's own cached counts.
 */
export async function getTeachersSummary(
  filter: PeopleSummaryFilter & { districts?: readonly string[] } = {},
  opts: { includeDemo?: boolean } = {}
): Promise<TeachersSummary> {
  // A fenced (district admin) summary lets the fence decide the demo school.
  // Only a district fence, or one school's own page, may include the demo school.
  const demoVisible = opts.includeDemo === true || filter.districts !== undefined;
  const f = {
    district: cleanFilterText(filter.district),
    schoolId: cleanFilterId(filter.schoolId),
    grade: filter.grade,
    section: cleanFilterId(filter.section),
    districts: fenceKey(filter.districts) ?? undefined,
    facets: filter.facets,
  };
  const unfiltered =
    !f.district && !f.schoolId && !f.grade && !f.section && !f.districts && !f.facets;
  const [summary, dash] = await Promise.all([
    cachedQuery(
      async () => {
        const where = peopleBase("TEACHER", f, demoVisible);
        const tutoring = { isActive: true, approvalStatus: "APPROVED" } as const;
        const fence = districtFence(f.districts);
        const { schoolScope } = adminPopulationScope(demoVisible);
        const learnerSchool: Prisma.SchoolWhereInput = {
          AND: [
            { deletedAt: null, ...schoolScope },
            ...(fence ? [fence] : []),
            ...(f.district ? [{ district: f.district }] : []),
            ...(f.schoolId ? [{ id: f.schoolId }] : []),
          ],
        };
        const liveAral = { deletedAt: null, archivedAt: null, isAralLearner: true } as const;
        const [
          groups,
          multiAdvisory,
          floating,
          aralVolunteers,
          volunteerTutors,
          tutorsWithLearners,
          learners,
          learnersOfTutors,
          learnersOfVolunteerTutors,
          learnersOfVolunteers,
        ] = await Promise.all([
          prisma.user.groupBy({
            by: ["isActive", "approvalStatus"],
            where,
            _count: { _all: true },
          }),
          prisma.user.count({
            where: { AND: [where, { teacherProfile: { advisoryMode: "MULTI_GRADE" } }] },
          }),
          prisma.user.count({
            where: { AND: [where, { teacherProfile: { advisoryMode: "FLOATING" } }] },
          }),
          prisma.user.count({ where: { AND: [where, { isActive: true }, VOLUNTEER] } }),
          prisma.user.count({
            where: {
              AND: [where, { isActive: true, approvalStatus: "APPROVED" }, TUTORS_ARAL, VOLUNTEER],
            },
          }),
          prisma.user.count({
            where: { AND: [where, { isActive: true, approvalStatus: "APPROVED" }, TUTORS_ARAL] },
          }),
          prisma.learner.count({ where: { AND: [ACTIVE_ENROLLED_LEARNER, { school: learnerSchool }] } }),
          // DepEd tutors' learners = all tutors' learners − volunteer tutors' learners
          // (a NOT on the volunteer rule drops rows with an empty employment type).
          prisma.learner.count({ where: { ...liveAral, aralTeacher: { AND: [where, tutoring] } } }),
          prisma.learner.count({ where: { ...liveAral, aralTeacher: { AND: [where, tutoring, VOLUNTEER] } } }),
          prisma.learner.count({
            where: { ...liveAral, aralTeacher: { AND: [where, { isActive: true }, VOLUNTEER] } },
          }),
        ]);
        const s: TeachersSummary = {
          total: 0,
          activeTeachers: 0,
          active: 0,
          inactive: 0,
          pendingApproval: 0,
          rejected: 0,
          multiAdvisory,
          floating,
          depedTeachers: 0,
          // Tutors minus volunteer tutors. A NOT on the volunteer rule would drop
          // every teacher whose employment type is empty (SQL NULL), nearly all of them.
          depedAralTutors: Math.max(tutorsWithLearners - volunteerTutors, 0),
          aralVolunteers,
          // Owner rule (2026-11-26): DepEd ARAL tutors + every ARAL volunteer,
          // so the two cards always add up to this one.
          allAralTutors: Math.max(tutorsWithLearners - volunteerTutors, 0) + aralVolunteers,
          learners,
          aralLearnersOfDepedTutors: Math.max(learnersOfTutors - learnersOfVolunteerTutors, 0),
          aralLearnersOfVolunteers: learnersOfVolunteers,
        };
        for (const g of groups) {
          const n = g._count._all;
          s.total += n;
          if (g.isActive) s.activeTeachers += n;
          if (g.approvalStatus === "PENDING") s.pendingApproval += n;
          else if (g.approvalStatus === "REJECTED") s.rejected += n;
          else if (g.isActive) s.active += n;
          else s.inactive += n;
        }
        s.depedTeachers = Math.max(s.activeTeachers - aralVolunteers, 0);
        return s;
      },
      {
        keyParts: ["admin-teachers-summary-v6", `demo:${demoVisible}`, keyOf(f)],
        tags: [adminAccounts, adminDashboard],
        profile: "aggregate",
      }
    ),
    unfiltered ? getAdminMetricCounts() : Promise.resolve(null),
  ]);
  if (!dash) return summary;
  return {
    ...summary,
    activeTeachers: dash.teacherCount,
    depedTeachers: Math.max(dash.teacherCount - summary.aralVolunteers, 0),
    pendingApproval: dash.pendingTeacherApprovals,
  };
}

/** One row of a district admin's read-only teacher list. No credentials, no contact data. */
export type DistrictTeacherRow = {
  id: string;
  listingName: string;
  school: { id: string; name: string } | null;
  isActive: boolean;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
  advisoryMode: "DEFAULT" | "FLOATING" | "MULTI_GRADE" | null;
  /** Advisory sections, "Grade 3 – Rose" style, teaching order. */
  advisory: string[];
  /** The teacher's own designation ("Teacher I", "ARAL volunteer"), as on the division list. */
  designation: string | null;
  avatarPath: string | null;
};

/**
 * A district admin's teacher list: live teachers of live schools inside
 * `districts` (from `requireAdminScope`, never the request), plus the list
 * filters. Selects no password, sign-in or contact field. Two Prisma calls.
 */
export async function getDistrictTeachersPage(
  districts: readonly string[],
  params: AccountsParams
): Promise<{ rows: DistrictTeacherRow[]; totalCount: number }> {
  const base = peopleBase(
    "TEACHER",
    {
      district: params.district,
      schoolId: params.schoolId,
      grade: params.grade,
      section: params.section,
      districts,
      facets: params.facets,
    },
    true
  );
  const q = params.q.trim();
  // The Teachers tabs (All, All ARAL tutors, ARAL volunteers, Pending), as on the division list.
  const tabWhere = params.tab ? teacherListTabWhere(params.tab) : null;
  const scoped: Prisma.UserWhereInput = tabWhere ? { AND: [base, tabWhere] } : base;
  const where: Prisma.UserWhereInput = q
    ? {
        AND: [
          scoped,
          {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { school: { name: { contains: q, mode: "insensitive" } } },
              { school: { schoolIdCode: { contains: q, mode: "insensitive" } } },
            ],
          },
        ],
      }
    : scoped;
  const [users, totalCount] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy:
        params.sort === "alphabetical"
          ? [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }]
          : accountsListOrderBy(params.sort),
      skip: params.skip,
      take: params.take,
      select: {
        id: true,
        fullName: true,
        firstName: true,
        middleName: true,
        lastName: true,
        isActive: true,
        approvalStatus: true,
        avatarPath: true,
        school: { select: { id: true, name: true } },
        teacherProfile: { select: { advisoryMode: true, designation: true } },
        advisorySections: {
          where: { deletedAt: null },
          select: { name: true, gradeLevel: { select: { type: true } } },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);
  const order = new Map(ACCOUNT_GRADE_VALUES.map((g, i) => [g, i]));
  return {
    totalCount,
    rows: users.map((u) => ({
      id: u.id,
      listingName:
        formatListingNameFromRecord(u) || u.fullName || `${u.firstName} ${u.lastName}`.trim(),
      school: u.school,
      isActive: u.isActive,
      approvalStatus: u.approvalStatus,
      advisoryMode: u.teacherProfile?.advisoryMode ?? null,
      designation: u.teacherProfile?.designation ?? null,
      avatarPath: u.avatarPath,
      advisory: [...u.advisorySections]
        .sort(
          (a, b) =>
            (order.get(a.gradeLevel.type) ?? 99) - (order.get(b.gradeLevel.type) ?? 99) ||
            a.name.localeCompare(b.name)
        )
        .map((s) => `${GRADE_LEVEL_LABELS[s.gradeLevel.type] ?? s.gradeLevel.type} – ${s.name}`),
    })),
  };
}

/** One row of a district admin's School Heads list. No password, sign-in or contact field. */
export type DistrictSchoolHeadRow = {
  id: string;
  listingName: string;
  school: { id: string; name: string; schoolIdCode: string | null; district: string | null } | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  profileCompleted: boolean;
  avatarPath: string | null;
};

/**
 * A district admin's School Heads list: live School Heads of live schools
 * inside `districts` (from `requireAdminScope`, never the request). Selects
 * no password, sign-in or contact field. Two Prisma calls.
 */
export async function getDistrictSchoolHeadsPage(
  districts: readonly string[],
  params: AccountsParams
): Promise<{ rows: DistrictSchoolHeadRow[]; totalCount: number }> {
  const base = peopleBase(
    "SCHOOL_HEAD",
    { district: params.district, schoolId: params.schoolId, districts },
    true
  );
  const q = params.q.trim();
  const where: Prisma.UserWhereInput = q
    ? {
        AND: [
          base,
          {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { school: { name: { contains: q, mode: "insensitive" } } },
              { school: { schoolIdCode: { contains: q, mode: "insensitive" } } },
            ],
          },
        ],
      }
    : base;
  const [users, totalCount] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy:
        params.sort === "alphabetical"
          ? [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }]
          : accountsListOrderBy(params.sort),
      skip: params.skip,
      take: params.take,
      select: {
        id: true,
        fullName: true,
        firstName: true,
        middleName: true,
        lastName: true,
        isActive: true,
        lastLoginAt: true,
        profileCompleted: true,
        avatarPath: true,
        school: { select: { id: true, name: true, schoolIdCode: true, district: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);
  return {
    totalCount,
    rows: users.map((u) => ({
      id: u.id,
      listingName:
        formatListingNameFromRecord(u) || u.fullName || `${u.firstName} ${u.lastName}`.trim(),
      school: u.school,
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt,
      profileCompleted: u.profileCompleted,
      avatarPath: u.avatarPath,
    })),
  };
}

export type SchoolHeadsSummary = {
  /** Every live School Head in scope — the dashboard's `schoolHeadCount`. */
  total: number;
  active: number;
  inactive: number;
  /** Still on a first-login/reset credential (`mustChangePassword`). */
  mustChangePassword: number;
  /** Never signed in (`lastLoginAt` is null). */
  neverSignedIn: number;
  /** Live schools in scope (demo scoped like the dashboard) with no live School Head account. */
  schoolsWithoutHead: number;
};

/** Four Prisma calls. Honours `district` and `schoolId`. */
export async function getSchoolHeadsSummary(
  filter: Pick<PeopleSummaryFilter, "district" | "schoolId"> = {}
): Promise<SchoolHeadsSummary> {
  // Admin views never list or count the demo tenant, demo session or not (owner
  // decision 2026-11-27): it belongs to Page Test Lab and the demo accounts only.
  const demoVisible = false;
  const f = {
    district: cleanFilterText(filter.district),
    schoolId: cleanFilterId(filter.schoolId),
  };
  const [summary, dash] = await Promise.all([
    cachedQuery(
      async () => {
        const where = peopleBase("SCHOOL_HEAD", f, demoVisible);
        const { schoolScope } = adminPopulationScope(demoVisible);
        const [groups, neverSignedIn, schoolsWithoutHead] = await Promise.all([
          prisma.user.groupBy({
            by: ["isActive", "mustChangePassword"],
            where,
            _count: { _all: true },
          }),
          prisma.user.count({ where: { AND: [where, { lastLoginAt: null }] } }),
          prisma.school.count({
            where: {
              deletedAt: null,
              ...schoolScope,
              ...(f.district ? { district: f.district } : {}),
              ...(f.schoolId ? { id: f.schoolId } : {}),
              users: { none: { role: "SCHOOL_HEAD", deletedAt: null } },
            },
          }),
        ]);
        const s: SchoolHeadsSummary = {
          total: 0,
          active: 0,
          inactive: 0,
          mustChangePassword: 0,
          neverSignedIn,
          schoolsWithoutHead,
        };
        for (const g of groups) {
          const n = g._count._all;
          s.total += n;
          if (g.isActive) s.active += n;
          else s.inactive += n;
          if (g.mustChangePassword) s.mustChangePassword += n;
        }
        return s;
      },
      {
        keyParts: ["admin-school-heads-summary-v2", `demo:${demoVisible}`, keyOf(f)],
        tags: [adminAccounts, schoolsList, adminDashboard],
        profile: "aggregate",
      }
    ),
    !f.district && !f.schoolId ? getAdminMetricCounts() : Promise.resolve(null),
  ]);
  return dash ? { ...summary, total: dash.schoolHeadCount } : summary;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * What the School Heads stat group shows (owner request 2026-11-27). Every
 * figure counts ACTIVE, live School Heads in scope, so the four sign-in slices
 * add up to `active`.
 */
export type SchoolHeadActivity = {
  /** Active School Heads: the headline. */
  active: number;
  /** Signed in during the last 30 days. */
  signedInThisMonth: number;
  /**
   * Changed the default (School ID) password to one they typed themselves
   * (sealed in the vault). Accounts whose password is "Not on record" are not
   * counted: nothing says whether they ever changed it.
   */
  ownPassword: number;
  /**
   * Their school has something waiting on them: teacher registrations to
   * approve, section transfer requests to decide, or no active school year
   * (decision rows of the School Head "Needs your attention" list).
   */
  withPendingTask: number;
  /** Has not finished School Head profiling (`profileCompleted` is false). */
  profileNotDone: number;
  /** Last sign-in, by age. The four add up to `active`. */
  lastSignIn: { within7Days: number; days8To30: number; over30Days: number; never: number };
};

/**
 * The School Heads stat group's figures. Sign-in ages are measured when the
 * query runs; the result is cached like the other aggregates, so a figure can
 * lag a fresh sign-in by the short cache lifetime.
 */
export async function getSchoolHeadActivity(
  filter: Pick<PeopleSummaryFilter, "district" | "schoolId"> & { districts?: readonly string[] } = {}
): Promise<SchoolHeadActivity> {
  // Admin views never list or count the demo tenant, demo session or not (owner
  // decision 2026-11-27): it belongs to Page Test Lab and the demo accounts only.
  // A district fence decides the demo school itself, as on the Teachers summary.
  const demoVisible = filter.districts !== undefined;
  const f = {
    district: cleanFilterText(filter.district),
    schoolId: cleanFilterId(filter.schoolId),
    districts: fenceKey(filter.districts) ?? undefined,
  };
  return cachedQuery(
    async () => {
      const heads: Prisma.UserWhereInput = {
        AND: [peopleBase("SCHOOL_HEAD", f, demoVisible), { isActive: true }],
      };
      const now = Date.now();
      const since = (days: number) => new Date(now - days * DAY_MS);
      const count = (where: Prisma.UserWhereInput) =>
        prisma.user.count({ where: { AND: [heads, where] } });
      const [active, within7Days, signedInThisMonth, never, ownPassword, withPendingTask, profileNotDone] =
        await Promise.all([
          prisma.user.count({ where: heads }),
          count({ lastLoginAt: { gte: since(7) } }),
          count({ lastLoginAt: { gte: since(30) } }),
          count({ lastLoginAt: null }),
          count({ passwordIsSchoolId: false, passwordVaultCipher: { not: null } }),
          count({
            school: {
              OR: [
                { users: { some: { role: "TEACHER", deletedAt: null, approvalStatus: "PENDING" } } },
                { sectionTransferRequests: { some: { status: "PENDING" } } },
                { schoolYears: { none: { isActive: true } } },
              ],
            },
          }),
          count({ profileCompleted: false }),
        ]);
      return {
        active,
        signedInThisMonth,
        ownPassword,
        withPendingTask,
        profileNotDone,
        lastSignIn: {
          within7Days,
          days8To30: signedInThisMonth - within7Days,
          over30Days: Math.max(0, active - signedInThisMonth - never),
          never,
        },
      };
    },
    {
      keyParts: ["admin-school-heads-activity-v1", `demo:${demoVisible}`, keyOf(f)],
      tags: [adminAccounts, schoolsList, adminDashboard],
      profile: "aggregate",
    }
  );
}

export type DistrictAdminsSummary = {
  total: number;
  active: number;
  inactive: number;
  /** Districts with at least one live school (demo scoped like the dashboard). */
  districtsTotal: number;
  /** ...of which at least one active, live District Admin is assigned. */
  districtsCovered: number;
  districtsWithoutAdmin: number;
  /** Names of the uncovered districts, alphabetical, capped at 50. */
  uncoveredDistricts: string[];
};

/**
 * Three Prisma calls. Honours `district`. The dashboard has no District Admin
 * card; the district list uses the dashboard's school scope.
 */
export async function getDistrictAdminsSummary(
  filter: Pick<PeopleSummaryFilter, "district"> = {}
): Promise<DistrictAdminsSummary> {
  // Admin views never list or count the demo tenant, demo session or not (owner
  // decision 2026-11-27): it belongs to Page Test Lab and the demo accounts only.
  const demoVisible = false;
  const f = { district: cleanFilterText(filter.district) };
  return cachedQuery(
    async () => {
      const where = accountsWhere({ role: "DISTRICT_ADMIN", ...f });
      const { schoolScope } = adminPopulationScope(demoVisible);
      const [groups, districtRows, assignmentRows] = await Promise.all([
        prisma.user.groupBy({ by: ["isActive"], where, _count: { _all: true } }),
        prisma.school.groupBy({
          by: ["district"],
          where: {
            deletedAt: null,
            ...schoolScope,
            district: f.district ? f.district : { not: null },
          },
        }),
        prisma.districtAdminAssignment.groupBy({
          by: ["district"],
          where: {
            ...(f.district ? { district: f.district } : {}),
            user: { deletedAt: null, isActive: true, role: "DISTRICT_ADMIN" },
          },
        }),
      ]);
      const covered = new Set(assignmentRows.map((r) => r.district));
      const districts = districtRows.flatMap((r) => (r.district ? [r.district] : []));
      const uncovered = districts.filter((d) => !covered.has(d)).sort((a, b) => a.localeCompare(b));
      const s: DistrictAdminsSummary = {
        total: 0,
        active: 0,
        inactive: 0,
        districtsTotal: districts.length,
        districtsCovered: districts.length - uncovered.length,
        districtsWithoutAdmin: uncovered.length,
        uncoveredDistricts: uncovered.slice(0, 50),
      };
      for (const g of groups) {
        const n = g._count._all;
        s.total += n;
        if (g.isActive) s.active += n;
        else s.inactive += n;
      }
      return s;
    },
    {
      keyParts: ["admin-district-admins-summary-v3", `demo:${demoVisible}`, keyOf(f)],
      tags: [adminAccounts, schoolsList],
      profile: "aggregate",
    }
  );
}

/** Filters the schools summary honours — matches the list's `district` / `region`. */
export type SchoolsSummaryFilter = { district?: string; region?: string };

export type SchoolsSummary = {
  /** Live schools, demo scoped like the dashboard — its `schoolsTotal`. */
  total: number;
  /** Its `schoolsActive`. */
  active: number;
  /** Its `schoolsInactive`. */
  inactive: number;
  /** Distinct named districts among the matching schools. */
  districtCount: number;
  /** Schools with no district recorded. */
  noDistrict: number;
  /** Schools per named district, most schools first (name asc on a tie). */
  byDistrict: { district: string; count: number }[];
};

/** One `groupBy`; unfiltered, total/active/inactive come from the dashboard's own counts. */
export async function getSchoolsSummary(
  filter: SchoolsSummaryFilter = {}
): Promise<SchoolsSummary> {
  // Admin views never list or count the demo tenant, demo session or not (owner
  // decision 2026-11-27): it belongs to Page Test Lab and the demo accounts only.
  const demoVisible = false;
  const f = {
    district: cleanFilterText(filter.district),
    region: cleanFilterText(filter.region),
  };
  const [summary, dash] = await Promise.all([
    cachedQuery(
      async () => {
        const { schoolScope } = adminPopulationScope(demoVisible);
        const groups = await prisma.school.groupBy({
          by: ["district", "isActive"],
          where: {
            deletedAt: null,
            ...schoolScope,
            ...(f.region ? { region: f.region } : {}),
            ...(f.district ? { district: f.district } : {}),
          },
          _count: { _all: true },
        });
        const s: SchoolsSummary = {
          total: 0,
          active: 0,
          inactive: 0,
          districtCount: 0,
          noDistrict: 0,
          byDistrict: [],
        };
        const perDistrict = new Map<string, number>();
        for (const g of groups) {
          const n = g._count._all;
          s.total += n;
          if (g.isActive) s.active += n;
          else s.inactive += n;
          if (g.district) perDistrict.set(g.district, (perDistrict.get(g.district) ?? 0) + n);
          else s.noDistrict += n;
        }
        s.districtCount = perDistrict.size;
        s.byDistrict = [...perDistrict]
          .map(([district, count]) => ({ district, count }))
          .sort((a, b) => b.count - a.count || a.district.localeCompare(b.district));
        return s;
      },
      {
        keyParts: ["admin-schools-summary-v3", `demo:${demoVisible}`, keyOf(f)],
        tags: [schoolsList, adminDashboard],
        profile: "aggregate",
      }
    ),
    !f.district && !f.region ? getAdminMetricCounts() : Promise.resolve(null),
  ]);
  return dash
    ? {
        ...summary,
        total: dash.schoolsTotal,
        active: dash.schoolsActive,
        inactive: dash.schoolsInactive,
      }
    : summary;
}

// ─── Learners hub ───────────────────────────────────────────────────────────

export const LEARNERS_HUB_PAGE_SIZE = 25;

export type LearnersHubSearchParams = {
  page?: string;
  /** Search by learner name. (There is no LRN column in the schema yet.) */
  q?: string;
  district?: string;
  schoolId?: string;
  /** `GradeLevelType`, KINDER..G12. */
  grade?: string;
  /** `Section.id`. */
  section?: string;
  /** `"yes"` | `"no"`. Anything else means no filter. */
  ip?: string;
  /** `"yes"` | `"no"`. Anything else means no filter. */
  aral?: string;
  /** `"male"` | `"female"`. Anything else means no filter. */
  sex?: string;
  /** Admin learner list tab: `all` | `aral` | `ip` | `removed`. */
  tab?: string;
  /** `LEARNER_HUB_SORTS`; anything else is alphabetical. */
  sort?: string;
  /** Rows per page (`PAGE_SIZE_OPTIONS`); read by the page, not here. */
  size?: string;
};

export type LearnersHubParams = {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
  q: string;
  district?: string;
  schoolId?: string;
  grade?: GradeLevelType;
  section?: string;
  /** true = IP learners only, false = non-IP only, undefined = all. */
  ip?: boolean;
  /** true = ARAL learners only, false = non-ARAL only, undefined = all. */
  aral?: boolean;
  /** One sex, or undefined for both. */
  sex?: "MALE" | "FEMALE";
  /** Undefined on lists without tabs: removed learners stay in, marked. */
  tab?: LearnerListTab;
  /** Undefined means alphabetical. */
  sort?: LearnerHubSort;
};

/** The learner list's order per sort, before the `id` tiebreaker. */
const LEARNER_HUB_ORDER_BY = {
  alphabetical: [{ lastName: "asc" }, { firstName: "asc" }],
  grade: [{ gradeLevel: { type: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
  school: [{ school: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
  "date-added": [{ createdAt: "desc" }],
} satisfies Record<LearnerHubSort, Prisma.LearnerOrderByWithRelationInput[]>;

assertOrderByCoversOptions(LEARNER_HUB_SORTS, LEARNER_HUB_ORDER_BY);

function yesNo(value: string | undefined): boolean | undefined {
  const v = value?.trim().toLowerCase();
  if (v === "yes") return true;
  if (v === "no") return false;
  return undefined;
}

/** Validates raw searchParams; invalid values are dropped, never thrown. */
export function parseLearnersHubParams(
  searchParams: LearnersHubSearchParams,
  pageSize: number = LEARNERS_HUB_PAGE_SIZE
): LearnersHubParams {
  const rawPage = Number.parseInt(searchParams.page ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const size = pageSize > 0 ? pageSize : LEARNERS_HUB_PAGE_SIZE;
  const q = (searchParams.q ?? "").trim().slice(0, 100);
  const schoolId = cleanFilterId(searchParams.schoolId);
  const tab = parseLearnerListTab(searchParams.tab);
  // A filter the tab does not offer is dropped, so it never narrows rows unseen.
  const programs = learnerProgramFilters(tab);
  const sex = searchParams.sex?.trim().toLowerCase();
  return {
    page,
    pageSize: size,
    skip: (page - 1) * size,
    take: size,
    q,
    district: cleanFilterText(searchParams.district),
    schoolId,
    grade: ACCOUNT_GRADE_VALUES.find((g) => g === searchParams.grade),
    // A section only has a chip/picker once a school is chosen; without one it
    // would filter rows invisibly, so it is dropped.
    section: schoolId ? cleanFilterId(searchParams.section) : undefined,
    ip: programs.ip ? yesNo(searchParams.ip) : undefined,
    aral: programs.aral ? yesNo(searchParams.aral) : undefined,
    sex: sex === "male" ? "MALE" : sex === "female" ? "FEMALE" : undefined,
    tab,
    ...(searchParams.sort ? { sort: LEARNER_HUB_SORTS.parse(searchParams.sort) } : {}),
  };
}

export function learnersHubTotalPages(
  totalCount: number,
  pageSize: number = LEARNERS_HUB_PAGE_SIZE
): number {
  return totalCount <= 0 ? 1 : Math.ceil(totalCount / pageSize);
}

const IP_VALUES = [...IP_ETHNICITIES];

/**
 * A learner is IP when either ethnicity slot holds an IP value (same rule as
 * the dashboard's `IP_LEARNER`). The "not IP" side is spelled out per slot
 * because a plain `NOT (... IN ...)` drops rows whose ethnicity is NULL.
 */
const IP_LEARNER: Prisma.LearnerWhereInput = {
  OR: [
    { ethnicity: { in: IP_VALUES } },
    { secondaryEthnicity: { in: IP_VALUES } },
  ],
};
const NOT_IP_LEARNER: Prisma.LearnerWhereInput = {
  AND: [
    { OR: [{ ethnicity: null }, { ethnicity: { notIn: IP_VALUES } }] },
    { OR: [{ secondaryEthnicity: null }, { secondaryEthnicity: { notIn: IP_VALUES } }] },
  ],
};

/**
 * The directory lists every live
 * (`deletedAt: null`) learner, demo school scoped by `adminPopulationScope`.
 * A learner with no active enrollment still appears, under their current
 * grade/section pointer. Removed (archived) learners appear too, marked; the
 * summary cards and the dashboard Learners card leave them out.
 */
function learnersHubWhere(
  f: Pick<LearnersHubParams, "q" | "district" | "schoolId" | "grade" | "section" | "ip" | "aral" | "sex" | "tab"> & {
    districts?: readonly string[];
  },
  demoVisible: boolean
): Prisma.LearnerWhereInput {
  const and: Prisma.LearnerWhereInput[] = [
    { deletedAt: null },
    adminPopulationScope(demoVisible).viaSchool,
  ];
  const fence = districtFence(f.districts);
  if (fence) and.push({ school: fence });
  if (f.district) and.push({ school: { district: f.district } });
  if (f.schoolId) and.push({ schoolId: f.schoolId });
  if (f.grade) and.push({ gradeLevel: { type: f.grade } });
  if (f.section) and.push({ sectionId: f.section });
  if (f.ip === true) and.push(IP_LEARNER);
  if (f.ip === false) and.push(NOT_IP_LEARNER);
  if (f.aral !== undefined) and.push({ isAralLearner: f.aral });
  if (f.sex) and.push({ gender: f.sex });
  if (f.tab === "all") and.push({ archivedAt: null });
  if (f.tab === "aral") and.push({ archivedAt: null, isAralLearner: true });
  if (f.tab === "ip") and.push({ archivedAt: null }, IP_LEARNER);
  if (f.tab === "removed") and.push({ archivedAt: { not: null } });
  if (f.q) and.push({ fullName: { contains: f.q, mode: "insensitive" } });
  return { AND: and };
}

/** One directory row. Deliberately thin: no ethnicity, age, address or contact data. */
export type LearnerHubRow = {
  id: string;
  fullName: string;
  /** Surname-first display form. */
  listingName: string;
  gender: "MALE" | "FEMALE";
  grade: GradeLevelType;
  gradeLabel: string;
  /** Placement ids, for the School Head transfer dialog's eligibility check. */
  gradeLevelId: string;
  sectionId: string | null;
  sectionName: string | null;
  school: { id: string; name: string };
  isAral: boolean;
  /** Computed server-side; the ethnicity itself never leaves this module. */
  isIp: boolean;
  /** Archived learners are listed but cannot be transferred. */
  archived: boolean;
};

/**
 * Division-wide learner directory page. Not cached (it is a paged list an admin
 * expects fresh). Two Prisma calls (page + count) in one `Promise.all`; the page
 * is one joined SQL statement. Ordered surname, first name, then `id` — the
 * tiebreaker keeps skip/take stable across pages.
 */
export async function getLearnersHubPage(
  params: LearnersHubParams
): Promise<{ rows: LearnerHubRow[]; totalCount: number }> {
  // Admin views never list or count the demo tenant, demo session or not (owner
  // decision 2026-11-27): it belongs to Page Test Lab and the demo accounts only.
  return queryLearnersHub(params, false);
}

/**
 * School Head "Learners" params. The school is NOT read from `searchParams`:
 * a `?schoolId=` / `?district=` in the URL is discarded, and the caller's own
 * school id (from the session, or `resolveSchoolContext` for a Super Admin
 * view) is the only school the result can carry. Supplying it also keeps the
 * `section` filter (which needs a school).
 */
export function parseSchoolLearnersParams(
  searchParams: Omit<LearnersHubSearchParams, "schoolId" | "district">,
  schoolId: string,
  pageSize: number = LEARNERS_HUB_PAGE_SIZE
): LearnersHubParams {
  return parseLearnersHubParams(
    { ...searchParams, schoolId, district: undefined },
    pageSize
  );
}

/**
 * The learner directory limited to ONE school. `schoolId` is a separate
 * argument that overrides whatever `params.schoolId` / `params.district` hold,
 * so a hand-built params object cannot widen it. The demo-school exclusion is
 * not applied: a School Head of the demo school must see their own learners
 * (the exclusion exists to keep demo rows out of division-wide figures).
 *
 * Callers must take `schoolId` from `requireSchoolUser("SCHOOL_HEAD")` or
 * `resolveSchoolContext`, never from the request.
 */
export function getSchoolLearnersPage(
  schoolId: string,
  params: LearnersHubParams
): Promise<{ rows: LearnerHubRow[]; totalCount: number }> {
  // An empty id is falsy in `learnersHubWhere` and would drop the school filter.
  if (!schoolId) throw new Error("getSchoolLearnersPage requires a schoolId");
  return queryLearnersHub({ ...params, schoolId, district: undefined }, true);
}

/**
 * A district admin's learner directory: every filter in `params`, always
 * inside the admin's `districts` (from `requireAdminScope`, never the request).
 * The demo exclusion is skipped because the fence already decides it: only
 * the demo district yields the demo school.
 */
export function getDistrictLearnersPage(
  districts: readonly string[],
  params: LearnersHubParams
): Promise<{ rows: LearnerHubRow[]; totalCount: number }> {
  return queryLearnersHub({ ...params, districts }, true);
}

async function queryLearnersHub(
  params: LearnersHubParams & { districts?: readonly string[] },
  demoVisible: boolean
): Promise<{ rows: LearnerHubRow[]; totalCount: number }> {
  const where = learnersHubWhere(params, demoVisible);
  const [learners, totalCount] = await Promise.all([
    prisma.learner.findMany({
      relationLoadStrategy: "join",
      where,
      orderBy: [...LEARNER_HUB_ORDER_BY[params.sort ?? "alphabetical"], { id: "asc" }],
      skip: params.skip,
      take: params.take,
      select: {
        id: true,
        fullName: true,
        firstName: true,
        middleName: true,
        lastName: true,
        gender: true,
        isAralLearner: true,
        ethnicity: true,
        secondaryEthnicity: true,
        gradeLevelId: true,
        sectionId: true,
        archivedAt: true,
        gradeLevel: { select: { type: true } },
        section: { select: { name: true } },
        school: { select: { id: true, name: true } },
      },
    }),
    prisma.learner.count({ where }),
  ]);
  return {
    totalCount,
    rows: learners.map((l) => ({
      id: l.id,
      fullName: l.fullName,
      listingName: formatListingNameFromRecord(l),
      gender: l.gender,
      grade: l.gradeLevel.type,
      gradeLabel: GRADE_LEVEL_LABELS[l.gradeLevel.type] ?? l.gradeLevel.type,
      gradeLevelId: l.gradeLevelId,
      sectionId: l.sectionId,
      sectionName: l.section?.name ?? null,
      school: l.school,
      isAral: l.isAralLearner,
      isIp: isIpLearner(l.ethnicity, l.secondaryEthnicity),
      archived: l.archivedAt !== null,
    })),
  };
}

export type LearnersSummary = {
  /**
   * Every live learner in scope, demo scoped like the dashboard — its "Learners"
   * card (`learnerCount`). `bySex` and `byGrade` each sum to this.
   */
  totalLearners: number;
  /**
   * Live learners holding an ACTIVE enrollment in an active school year, in live
   * schools — the dashboard's "enrolled" figure (the IP card's denominator).
   */
  enrolledThisYear: number;
  /** Every live learner flagged ARAL — the dashboard's `aralCount`. */
  aralLearners: number;
  /** Enrolled IP learners — the dashboard IP card's `ipLearners`. */
  ipLearners: number;
  /** `ipLearners / enrolledThisYear`, e.g. "33.3%", or "—" when none are enrolled. */
  ipPercent: string;
  /** Enrolled IP learners by group; a learner with two IP groups counts in both. Largest first. */
  ipByGroup: { key: string; name: string; count: number }[];
  bySex: { male: number; female: number };
  /**
   * By the learner's current grade pointer, over `totalLearners`, teaching order
   * (then Floating, then "Unassigned" for a pointer that resolves to no grade).
   * Only buckets with learners appear.
   */
  /** `aral` is how many of `count` are ARAL learners. */
  byGrade: { grade: GradeLevelType | "UNASSIGNED"; label: string; count: number; aral: number }[];
};

/** Optional scope for the learner summary; no filter means the whole division. */
export type LearnersSummaryFilter = {
  district?: string;
  schoolId?: string;
  /** A district admin's fence (see `districtFence`); never from the request. */
  districts?: readonly string[];
};

/**
 * Six `groupBy`/`count` calls plus one small grade lookup (about 13 rows per
 * school); no learner rows are loaded. Cached under `adminDashboard` +
 * `schoolsList` (the tags learner create/archive/import and school changes
 * already bust), 60s TTL. Unfiltered, `totalLearners`, `aralLearners`,
 * `enrolledThisYear`, `ipLearners` and `ipPercent` are read from
 * `getAdminMetricCounts` / `getAdminIpAndAdvisoryMetrics`, so they are the
 * dashboard's own cache entries.
 */
export async function getLearnersSummary(
  filter: LearnersSummaryFilter = {},
  opts: { includeDemo?: boolean } = {}
): Promise<LearnersSummary> {
  // A fenced (district admin) summary lets the fence decide the demo school.
  const demoVisible =
    opts.includeDemo === true || filter.districts !== undefined;
  const f = {
    district: cleanFilterText(filter.district),
    schoolId: cleanFilterId(filter.schoolId),
    districts: fenceKey(filter.districts) ?? undefined,
  };
  const unfiltered = !f.district && !f.schoolId && !f.districts;
  const [summary, counts, ipDash] = await Promise.all([
    cachedQuery(
      async () => {
        // Removed (archived) learners stay in the directory list, marked, but
        // are not counted: they have no active enrollment, so counting them
        // made "Learners" exceed "Enrolled this school year".
        const base: Prisma.LearnerWhereInput = {
          AND: [learnersHubWhere({ q: "", ...f }, demoVisible), { archivedAt: null }],
        };
        // The dashboard's enrolled/IP population also requires a live school.
        const enrolled: Prisma.LearnerWhereInput = {
          AND: [base, ACTIVE_ENROLLED_LEARNER, { school: { deletedAt: null } }],
        };
        const [bySexRows, byGradeLevel, aralLearners, enrolledThisYear, ipRows] =
          await Promise.all([
            prisma.learner.groupBy({ by: ["gender"], where: base, _count: { _all: true } }),
            prisma.learner.groupBy({
              by: ["gradeLevelId", "isAralLearner"],
              where: base,
              _count: { _all: true },
            }),
            prisma.learner.count({ where: { AND: [base, { isAralLearner: true }] } }),
            prisma.learner.count({ where: enrolled }),
            prisma.learner.groupBy({
              by: ["ethnicity", "secondaryEthnicity"],
              where: { AND: [enrolled, IP_LEARNER] },
              _count: { _all: true },
            }),
          ]);

        // Grade levels are per school, so `gradeLevelId` is folded to the grade
        // type. One small lookup for the ids that actually have learners.
        const gradeRows = byGradeLevel.length
          ? await prisma.gradeLevel.findMany({
              where: { id: { in: byGradeLevel.map((g) => g.gradeLevelId) } },
              select: { id: true, type: true },
            })
          : [];
        const typeById = new Map(gradeRows.map((g) => [g.id, g.type]));
        const perGrade = new Map<GradeLevelType | "UNASSIGNED", number>();
        const aralPerGrade = new Map<GradeLevelType | "UNASSIGNED", number>();
        for (const g of byGradeLevel) {
          const type = typeById.get(g.gradeLevelId) ?? "UNASSIGNED";
          perGrade.set(type, (perGrade.get(type) ?? 0) + g._count._all);
          if (g.isAralLearner) aralPerGrade.set(type, (aralPerGrade.get(type) ?? 0) + g._count._all);
        }

        const bySex = { male: 0, female: 0 };
        for (const r of bySexRows) {
          if (r.gender === "MALE") bySex.male += r._count._all;
          else bySex.female += r._count._all;
        }
        const ip = summarizeIpRows(ipRows);
        const order: (GradeLevelType | "UNASSIGNED")[] = [
          ...ACCOUNT_GRADE_VALUES,
          "FLOATING",
          "UNASSIGNED",
        ];

        return {
          totalLearners: bySex.male + bySex.female,
          enrolledThisYear,
          aralLearners,
          ipLearners: ip.ipCount,
          ipPercent: formatPercent(ip.ipCount, enrolledThisYear),
          ipByGroup: ip.kinds
            .map((k) => ({ key: k.key, name: k.name, count: k.value }))
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
          bySex,
          byGrade: order.flatMap((grade) => {
            const count = perGrade.get(grade) ?? 0;
            return count > 0
              ? [
                  {
                    grade,
                    label: grade === "UNASSIGNED" ? "Unassigned" : (GRADE_LEVEL_LABELS[grade] ?? grade),
                    count,
                    aral: aralPerGrade.get(grade) ?? 0,
                  },
                ]
              : [];
          }),
        } satisfies LearnersSummary;
      },
      {
        keyParts: ["admin-learners-summary-v3", `demo:${demoVisible}`, keyOf(f)],
        tags: [adminDashboard, schoolsList],
        profile: "aggregate",
      }
    ),
    unfiltered ? getAdminMetricCounts() : Promise.resolve(null),
    unfiltered ? getAdminIpAndAdvisoryMetrics() : Promise.resolve(null),
  ]);
  return {
    ...summary,
    ...(counts
      ? { totalLearners: counts.learnerCount, aralLearners: counts.aralCount }
      : {}),
    ...(ipDash
      ? {
          enrolledThisYear: ipDash.national.totalLearners,
          ipLearners: ipDash.national.ipLearners,
          ipPercent: ipDash.national.ipPercent,
        }
      : {}),
  };
}

/**
 * Learner overview for ONE school (School Head "Learners" cards). Same figures
 * and definitions as the admin summary, pinned to `schoolId`, which must come
 * from the session / `resolveSchoolContext`. The demo exclusion is skipped so a
 * demo school's own head still sees their learners.
 */
/** One school's teacher stat group, for its School Head (the demo school included). */
export function getSchoolTeachersSummary(schoolId: string): Promise<TeachersSummary> {
  // An empty id would be cleaned to "no filter" and widen to the division.
  if (!cleanFilterId(schoolId)) throw new Error("getSchoolTeachersSummary requires a schoolId");
  return getTeachersSummary({ schoolId }, { includeDemo: true });
}

export function getSchoolLearnersSummary(schoolId: string): Promise<LearnersSummary> {
  // An empty id would be cleaned to "no filter" and widen to the division.
  if (!cleanFilterId(schoolId)) throw new Error("getSchoolLearnersSummary requires a schoolId");
  return getLearnersSummary({ schoolId }, { includeDemo: true });
}
