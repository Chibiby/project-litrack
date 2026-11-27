import {
  narrowFacetsToTab,
  teacherFacetsForTab,
  parseTeacherFacets,
  parseTeacherListTab,
  teacherFacetWhere,
  teacherListTabWhere,
  type TeacherFacets,
  type TeacherListTab,
} from "@/lib/teachers/teacher-filters";
import "server-only";
import type {
  GradeLevelType,
  Prisma,
  TeacherApprovalStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEMO_DISTRICT_NAME } from "@/lib/demo/constants";
import { defaultSchoolHeadPassword } from "@/lib/auth/school-head-password";
import { isSyntheticEmail } from "@/lib/auth/synthetic-email";
import { findSignInSchoolHeadIds } from "@/lib/auth/school-head-sign-in";
import { assertOrderByCoversOptions, defineSort } from "@/lib/sort/registry";
import { formatListingNameFromRecord } from "@/lib/names";

/**
 * Super Admin accounts console read model.
 *
 * Deliberately NOT run through `cachedQuery`, for the same reason recorded in
 * the read model this replaces (`src/lib/admin/school-accounts.ts`): this list
 * drives credential actions (reveal / reset / impersonate), and an admin who
 * has just reset a password must see the new state on the very next render or
 * they will reset it again. The page is `force-dynamic` and Super-Admin-only,
 * and the query below is bounded at 3 Prisma calls regardless of row count, so
 * the cost of skipping the cache is a non-issue.
 *
 * The 3-call bound is load-bearing: a production outage was
 * caused by an admin list page that fanned out queries per row against a pool
 * whose `connection_limit` is floored at 3. Nothing in this module may add a
 * per-row query, a per-row `await` inside `.map()`, or a per-row Supabase Admin
 * call — that is strictly worse than a query, it is an HTTP round trip.
 */

export const ACCOUNTS_PAGE_SIZE = 20;

/**
 * "Sort by" for the Super Admin accounts console. Alphabetical is the
 * default — this is a name-bearing list, and surname-first order (`lastName`
 * then `firstName`) is what `listingName` renders, never the denormalized
 * `fullName`.
 */
export const ACCOUNT_LIST_SORTS = defineSort(
  [
    { value: "alphabetical", label: "Alphabetical" },
    { value: "role", label: "Role" },
    { value: "school", label: "School" },
    { value: "date-added", label: "Date added" },
    { value: "status", label: "Status" },
  ] as const,
  "alphabetical"
);

export type AccountListSort = (typeof ACCOUNT_LIST_SORTS.options)[number]["value"];

/**
 * The primary `orderBy` clause per sort option, without the tiebreaker.
 * Kept alongside `ACCOUNT_LIST_SORTS` so an option added to one and not the
 * other is a build-time (`satisfies`) and test-time
 * (`assertOrderByCoversOptions`) failure rather than a silently unsorted
 * table.
 */
const ACCOUNT_SORT_ORDER_BY = {
  alphabetical: [{ lastName: "asc" }, { firstName: "asc" }],
  role: [{ role: "asc" }, { lastName: "asc" }, { firstName: "asc" }],
  school: [{ school: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
  "date-added": [{ createdAt: "desc" }],
  status: [{ isActive: "desc" }, { lastName: "asc" }, { firstName: "asc" }],
} satisfies Record<AccountListSort, Prisma.UserOrderByWithRelationInput[]>;

assertOrderByCoversOptions(ACCOUNT_LIST_SORTS, ACCOUNT_SORT_ORDER_BY);

/**
 * Prisma `orderBy` array for a parsed accounts list sort, always ending in
 * the `id` tiebreaker. This list is server-paginated with skip/take — `role`,
 * `school`, `date-added` and `status` are not unique keys, so without the
 * tiebreaker Postgres can repeat or skip a row across pages.
 */
export function accountsListOrderBy(
  sort: AccountListSort
): Prisma.UserOrderByWithRelationInput[] {
  return [...ACCOUNT_SORT_ORDER_BY[sort], { id: "asc" }];
}

/**
 * The Password cell, a discriminated union computed once here so the table
 * only ever renders what it is given, never re-derives it.
 *
 * A teacher, Super Admin or district admin row can only ever be
 * `never_stored`: the branch that produces `sealed` / `school_id` /
 * `not_recorded` sits inside the `role === "SCHOOL_HEAD"` check in
 * `accountPasswordState` below, so nothing else can reach it.
 */
export type AccountPasswordState =
  | { kind: "school_id"; value: string }
  | { kind: "sealed" }
  | { kind: "not_recorded" }
  | { kind: "never_stored" };

/** What the account signs in with — a username for Super Admin, an email otherwise. */
export type AccountSignIn =
  | { kind: "username"; value: string }
  | { kind: "email"; value: string; synthetic: boolean };

export type AccountRow = {
  id: string;
  role: UserRole;
  fullName: string;
  /**
   * Surname-first display form ("Lastname, Firstname Middlename"), built from
   * `firstName`/`middleName`/`lastName` via `formatListingNameFromRecord` —
   * never by parsing `fullName` apart. `fullName` keeps its existing shape
   * and fallback above: search, import and dedupe depend on that stored
   * value, so this is an added display field, not a replacement.
   */
  listingName: string;
  avatarPath: string | null;
  schoolId: string | null;
  school: { id: string; name: string; schoolIdCode: string } | null;
  signIn: AccountSignIn;
  isActive: boolean;
  mustChangePassword: boolean;
  /** Teacher self-registration status; null for SCHOOL_HEAD / SUPER_ADMIN rows. */
  approvalStatus: TeacherApprovalStatus | null;
  password: AccountPasswordState;
  /** The teacher profile's designation ("Teacher", "Master Teacher", …); null when blank or not a teacher. */
  designation: string | null;
  /** True only for the oldest active School Head row used by school sign-in. */
  signInHead: boolean;
  /**
   * Districts a DISTRICT_ADMIN row supervises, sorted; `null` for every other
   * role. Never derived from the row itself — `DistrictAdminAssignment` is a
   * separate table (docs/specs/district-admin.md 3.1) — so this is filled in
   * by a batched lookup alongside the page, never a per-row query.
   */
  districtAdminDistricts: string[] | null;
  /**
   * True when `email` is a real mailbox, i.e. NOT synthetic. Computed once
   * here from `isSyntheticEmail` — the table must not re-derive this from the
   * address string, because the "no mailbox" chip and the reset-vs-recover
   * hint both depend on this one decision agreeing everywhere.
   */
  canRecoverByEmail: boolean;
};

export type AccountsParams = {
  page: number;
  pageSize: number;
  skip: number;
  take: number;
  q: string;
  role?: UserRole;
  schoolId?: string;
  /** Teachers who advise a section of this grade; only ever set with role TEACHER. */
  grade?: GradeLevelType;
  /**
   * Teachers who advise this section (`Section.id`); only ever set with role
   * TEACHER. Section ids are globally unique, so no school is needed to apply it.
   */
  section?: string;
  /**
   * `School.district` for School Heads and Teachers (via their school);
   * `DistrictAdminAssignment.district` for District Admins. Without a role it
   * matches either.
   */
  district?: string;
  /** Advisory / teacher type / status filters; only ever set with role TEACHER. */
  facets?: TeacherFacets;
  /** The Teachers table's tab; only ever set (and never "all") with role TEACHER. */
  tab?: TeacherListTab;
  sort: AccountListSort;
};

/** Small, all-account overview shown above the management list. */
export type AccountSummary = {
  totalCount: number;
  activeCount: number;
  inactiveCount: number;
  schoolHeadCount: number;
  teacherCount: number;
  districtAdminCount: number;
};

const ROLE_VALUES: readonly UserRole[] = [
  "SUPER_ADMIN",
  "SCHOOL_HEAD",
  "TEACHER",
  "DISTRICT_ADMIN",
];

function isUserRole(value: string | undefined): value is UserRole {
  return value !== undefined && (ROLE_VALUES as readonly string[]).includes(value);
}

/** FLOATING is an advisory mode, not a grade a section belongs to. */
export const ACCOUNT_GRADE_VALUES: readonly GradeLevelType[] = [
  "KINDER",
  "G1",
  "G2",
  "G3",
  "G4",
  "G5",
  "G6",
  "G7",
  "G8",
  "G9",
  "G10",
  "G11",
  "G12",
];

function isAccountGrade(value: string | undefined): value is GradeLevelType {
  return value !== undefined && (ACCOUNT_GRADE_VALUES as readonly string[]).includes(value);
}

/** An id-shaped filter value: trimmed, non-empty, at most 64 characters. */
export function cleanFilterId(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v && v.length <= 64 ? v : undefined;
}

/** A free-text filter value (a district name): trimmed, non-empty, at most 120 characters. */
export function cleanFilterText(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v && v.length <= 120 ? v : undefined;
}

export function parseAccountsParams(
  searchParams: {
    page?: string;
    q?: string;
    role?: string;
    schoolId?: string;
    grade?: string;
    section?: string;
    district?: string;
    sort?: string;
    advisory?: string;
    type?: string;
    status?: string;
    tab?: string;
  },
  pageSize: number = ACCOUNTS_PAGE_SIZE
): AccountsParams {
  const rawPage = Number.parseInt(searchParams.page ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const q = (searchParams.q ?? "").trim();
  const size = pageSize > 0 ? pageSize : ACCOUNTS_PAGE_SIZE;
  const role = isUserRole(searchParams.role) ? searchParams.role : undefined;
  const schoolId = searchParams.schoolId?.trim() || undefined;
  const tab = role === "TEACHER" ? parseTeacherListTab(searchParams.tab) : "all";
  // Grade and section filter by advisory section, which a tab with no advisory drops.
  const advisory = role === "TEACHER" && teacherFacetsForTab(tab).advisory;
  const grade = advisory && isAccountGrade(searchParams.grade) ? searchParams.grade : undefined;
  const section = advisory && schoolId ? cleanFilterId(searchParams.section) : undefined;
  const district = cleanFilterText(searchParams.district);
  const sort = ACCOUNT_LIST_SORTS.parse(searchParams.sort);
  const facets = role === "TEACHER" ? narrowFacetsToTab(parseTeacherFacets(searchParams), tab) : undefined;
  return {
    page,
    pageSize: size,
    skip: (page - 1) * size,
    take: size,
    q,
    role,
    schoolId,
    grade,
    section,
    district,
    ...(facets && (facets.advisory || facets.teacherType || facets.status) ? { facets } : {}),
    ...(tab !== "all" ? { tab } : {}),
    sort,
  };
}

export function accountsTotalPages(
  totalCount: number,
  pageSize: number = ACCOUNTS_PAGE_SIZE
): number {
  if (totalCount <= 0) return 1;
  return Math.ceil(totalCount / pageSize);
}

/**
 * A single grouped query keeps the overview truthful without loading account
 * rows into memory. It intentionally ignores list filters: the cards describe
 * the full accounts directory, while the table below describes the filtered
 * result set.
 */
export async function getAccountSummary(): Promise<AccountSummary> {
  const groups = await prisma.user.groupBy({
    by: ["role", "isActive"],
    where: accountsWhere({}),
    _count: { _all: true },
  });

  return groups.reduce<AccountSummary>(
    (summary, group) => {
      const count = group._count._all;
      summary.totalCount += count;
      if (group.isActive) summary.activeCount += count;
      else summary.inactiveCount += count;
      if (group.role === "SCHOOL_HEAD") summary.schoolHeadCount += count;
      if (group.role === "TEACHER") summary.teacherCount += count;
      if (group.role === "DISTRICT_ADMIN") summary.districtAdminCount += count;
      return summary;
    },
    {
      totalCount: 0,
      activeCount: 0,
      inactiveCount: 0,
      schoolHeadCount: 0,
      teacherCount: 0,
      districtAdminCount: 0,
    }
  );
}

/**
 * `deletedAt: null` unconditionally: `/admin/archive` already owns
 * soft-deleted accounts, and a console whose buttons reset passwords and mint
 * impersonation sessions must never offer either against a row that no longer
 * signs in.
 */
export function accountsWhere(params: {
  role?: UserRole;
  schoolId?: string;
  q?: string;
  grade?: GradeLevelType;
  section?: string;
  district?: string;
  facets?: TeacherFacets;
  tab?: TeacherListTab;
}): Prisma.UserWhereInput {
  // Never the demo tenant (owner decision 2026-11-27): not its school's
  // accounts, not the demo district admin. Page Test Lab opens those itself.
  const and: Prisma.UserWhereInput[] = [
    { OR: [{ schoolId: null }, { school: { deletedAt: null, isDemo: false } }] },
  ];
  // Only a district admin can hold an assignment, so other roles skip the join.
  if (!params.role || params.role === "DISTRICT_ADMIN") {
    and.push({ NOT: { districtAssignments: { some: { district: DEMO_DISTRICT_NAME } } } });
  }
  const where: Prisma.UserWhereInput = { deletedAt: null, AND: and };
  if (params.role) where.role = params.role;
  if (params.schoolId) where.schoolId = params.schoolId;
  if (params.grade || params.section) {
    // One `some` so a grade and a section must both hold for the same section.
    where.advisorySections = {
      some: {
        deletedAt: null,
        ...(params.section ? { id: params.section } : {}),
        ...(params.grade ? { gradeLevel: { type: params.grade, deletedAt: null } } : {}),
      },
    };
  }
  if (params.district) {
    const viaSchool: Prisma.UserWhereInput = { school: { district: params.district } };
    const viaAssignment: Prisma.UserWhereInput = {
      districtAssignments: { some: { district: params.district } },
    };
    if (params.role === "DISTRICT_ADMIN") and.push(viaAssignment);
    else if (params.role) and.push(viaSchool);
    else and.push({ OR: [viaSchool, viaAssignment] });
  }
  if (params.facets) and.push(...teacherFacetWhere(params.facets));
  const tabWhere = params.tab ? teacherListTabWhere(params.tab) : null;
  if (tabWhere) and.push(tabWhere);
  const q = params.q?.trim();
  if (q) {
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { username: { contains: q, mode: "insensitive" } },
      { school: { name: { contains: q, mode: "insensitive" } } },
      { school: { schoolIdCode: { contains: q, mode: "insensitive" } } },
    ];
  }
  return where;
}

type AccountsPageUser = {
  id: string;
  role: UserRole;
  fullName: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  email: string;
  username: string | null;
  avatarPath: string | null;
  schoolId: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  approvalStatus: TeacherApprovalStatus | null;
  passwordIsSchoolId: boolean;
  passwordVaultCipher: string | null;
  school: { id: string; name: string; schoolIdCode: string } | null;
};

/**
 * The SCHOOL_HEAD-only branch is the entire reason a teacher row cannot carry
 * `sealed` or `school_id` — nothing outside this `if` produces them. Mirrors
 * the invariant `passwordChangeFields` already enforces on the write side (see
 * `src/lib/auth/password-vault.ts`).
 */
function accountPasswordState(user: AccountsPageUser): AccountPasswordState {
  if (user.role !== "SCHOOL_HEAD") return { kind: "never_stored" };
  if (user.passwordIsSchoolId) {
    return {
      kind: "school_id",
      value: defaultSchoolHeadPassword(user.school?.schoolIdCode ?? ""),
    };
  }
  if (user.passwordVaultCipher !== null) return { kind: "sealed" };
  return { kind: "not_recorded" };
}

function accountSignIn(user: AccountsPageUser): AccountSignIn {
  // Both admin roles sign in with a username, like `loginAdmin` resolves
  // (spec 3.3) — a district admin's email is synthetic and never shown as a
  // sign-in value.
  if (user.role === "SUPER_ADMIN" || user.role === "DISTRICT_ADMIN") {
    return { kind: "username", value: user.username ?? user.email };
  }
  return { kind: "email", value: user.email, synthetic: isSyntheticEmail(user.email) };
}

/**
 * At most 4 Prisma calls, constant in row count:
 *  1. `user.findMany` with `relationLoadStrategy: "join"` — one SQL statement
 *     for the page of rows plus their joined `school`.
 *  2. `user.count` for the pager.
 *  3. one batch lookup for the oldest active School Head in each page school.
 *  4. one batch lookup for every DISTRICT_ADMIN row's assigned districts.
 * The page and count run inside one `Promise.all`; the two batch lookups are
 * each one bounded query for the whole page, never a per-row query. No
 * per-row `await` inside `.map()`, no per-row Supabase Admin call — the
 * mapping below is pure. Call 4 is skipped outright when the page holds no
 * DISTRICT_ADMIN row, which is every page until district admins exist.
 */
export async function getAccountsPage(
  params: AccountsParams
): Promise<{ rows: AccountRow[]; totalCount: number }> {
  const where = accountsWhere(params);

  const [users, totalCount] = await Promise.all([
    prisma.user.findMany({
      relationLoadStrategy: "join",
      where,
      orderBy: accountsListOrderBy(params.sort),
      skip: params.skip,
      take: params.take,
      select: {
        id: true,
        role: true,
        fullName: true,
        firstName: true,
        middleName: true,
        lastName: true,
        email: true,
        username: true,
        avatarPath: true,
        schoolId: true,
        isActive: true,
        mustChangePassword: true,
        approvalStatus: true,
        passwordIsSchoolId: true,
        // Selected only to be turned into a boolean/state below. Must never
        // reach the client component.
        passwordVaultCipher: true,
        school: { select: { id: true, name: true, schoolIdCode: true } },
        teacherProfile: { select: { designation: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  const signInHeadIds = await findSignInSchoolHeadIds(
    users.flatMap((user) =>
      user.role === "SCHOOL_HEAD" && user.schoolId ? [user.schoolId] : []
    )
  );

  const districtAdminIds = users
    .filter((user) => user.role === "DISTRICT_ADMIN")
    .map((user) => user.id);
  const districtsByUserId = new Map<string, string[]>();
  if (districtAdminIds.length > 0) {
    const assignments = await prisma.districtAdminAssignment.findMany({
      where: { userId: { in: districtAdminIds } },
      select: { userId: true, district: true },
      orderBy: { district: "asc" },
    });
    for (const row of assignments) {
      const list = districtsByUserId.get(row.userId);
      if (list) list.push(row.district);
      else districtsByUserId.set(row.userId, [row.district]);
    }
  }

  return {
    totalCount,
    rows: users.map((user) => ({
      id: user.id,
      role: user.role,
      fullName: user.fullName || `${user.firstName} ${user.lastName}`.trim(),
      // Some older School Head accounts carry only `fullName`, with empty
      // first and last names. Without the fallback their row had no name.
      listingName:
        formatListingNameFromRecord(user) ||
        user.fullName ||
        `${user.firstName} ${user.lastName}`.trim(),
      avatarPath: user.avatarPath,
      schoolId: user.schoolId,
      school: user.school,
      signIn: accountSignIn(user),
      isActive: user.isActive,
      mustChangePassword: user.mustChangePassword,
      approvalStatus: user.approvalStatus,
      password: accountPasswordState(user),
      designation: user.teacherProfile?.designation?.trim() || null,
      signInHead: signInHeadIds.has(user.id),
      districtAdminDistricts:
        user.role === "DISTRICT_ADMIN" ? districtsByUserId.get(user.id) ?? [] : null,
      canRecoverByEmail: !isSyntheticEmail(user.email),
    })),
  };
}
