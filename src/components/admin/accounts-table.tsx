"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { KeyRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { ListTabs } from "@/components/admin/management/list-tabs";
import {
  TEACHER_LIST_TABS,
  TEACHER_LIST_TAB_LABELS,
  parseTeacherListTab,
} from "@/lib/teachers/teacher-filters";
import {
  AccountRowActions,
  PasswordCell,
} from "@/components/admin/account-row-actions";
import { AccountProfileSidePanel } from "@/components/admin/account-profile-panel";
import { EmptyState } from "@/components/dashboard/empty-state";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { ListNavigationProvider } from "@/components/nav/list-navigation";
import { ListBusyRegion, TableSectionSkeleton } from "@/components/loading";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  CellText,
  NoValue,
  RowActions,
} from "@/components/ui/table";
import { ResponsiveTable, StackedList, StackedRow } from "@/components/ui/responsive-table";
import {
  ListFilterBar,
  describeActiveFilters,
  type ListFilterField,
} from "@/components/admin/management/list-filter-bar";
import { ListPager, PageOutOfRangeState } from "@/components/admin/management/list-pager";
import { ListTable, ListToolbarControls, useListHiddenColumns, type ListColumn } from "@/components/admin/management/list-toolbar";
import {
  exportAdminDistrictAdminsList,
  exportAdminSchoolHeadsList,
  exportAdminTeachersList,
} from "@/lib/actions/admin-list-export";
import type { SortOption } from "@/lib/sort/registry";
import type { AccountListSort, AccountRow } from "@/lib/admin/accounts";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
import type { UserRole } from "@prisma/client";

/** The roles that have their own accounts page; each page lists exactly one. */
export type ManagedAccountRole = Extract<
  UserRole,
  "TEACHER" | "SCHOOL_HEAD" | "DISTRICT_ADMIN" | "SUPER_ADMIN"
>;

const ROLE_COPY: Record<
  ManagedAccountRole,
  {
    plural: string;
    /** What the place column shows for this role, or null for no column. */
    place: "school" | "districts" | null;
    emptyDescription: string;
    emptyAction?: { href: string; label: string };
  }
> = {
  TEACHER: {
    plural: "Teachers",
    place: "school",
    emptyDescription: "Teachers appear here once they register at a school.",
  },
  SCHOOL_HEAD: {
    plural: "School Heads",
    place: "school",
    emptyDescription: "A School Head account is created with its school.",
    emptyAction: { href: ADMIN_ROUTES.newSchool, label: "Create a school" },
  },
  DISTRICT_ADMIN: {
    plural: "District admins",
    place: "districts",
    emptyDescription: "District admin accounts appear here once they are set up.",
  },
  SUPER_ADMIN: {
    plural: "Admin accounts",
    place: null,
    emptyDescription: "Division and Developer Admin accounts appear here once they are set up.",
  },
};

export type AccountsTableList = {
  page: number;
  pageSize: number;
  /** The page size with no `?size=` (threaded in: `@/lib/admin/accounts` is server-only). */
  defaultPageSize?: number;
  totalPages: number;
  totalCount: number;
  q: string;
  /**
   * "Sort by" for this table. `AccountListSort` and the option list live in
   * `@/lib/admin/accounts`, a `server-only` module; both are imported here as
   * types only, so the option data is threaded in as a prop by the server page
   * rather than imported at runtime from a Client Component.
   */
  sort?: AccountListSort;
  sortOptions?: readonly SortOption<AccountListSort>[];
};

/** The sign-in as a small second line under the name (desktop table). */
function SignInLine({ row }: { row: AccountRow }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      <span className="truncate" title={row.signIn.value}>
        {row.signIn.value}
      </span>
      {row.signIn.kind === "email" && row.signIn.synthetic ? (
        <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-2xs">
          No mailbox
        </Badge>
      ) : null}
    </span>
  );
}

function SignInCell({ row }: { row: AccountRow }) {
  if (row.signIn.kind === "username")
    return <span className="text-sm">{row.signIn.value}</span>;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="break-all text-sm">{row.signIn.value}</span>
      {row.signIn.synthetic ? (
        <Badge variant="outline">No mailbox</Badge>
      ) : null}
    </div>
  );
}

function StatusCell({ row }: { row: AccountRow }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Badge
        variant="outline"
        className={
          row.isActive
            ? "border-success-200 bg-success-50 text-success-700 dark:border-success-800 dark:bg-success-950/30 dark:text-success-300"
            : "border-border bg-muted text-muted-foreground"
        }
      >
        <span
          className={
            row.isActive
              ? "mr-1 size-1.5 rounded-full bg-success-500"
              : "mr-1 size-1.5 rounded-full bg-muted-foreground"
          }
        />
        {row.isActive ? "Active" : "Inactive"}
      </Badge>
      {row.approvalStatus === "PENDING" ? (
        <Badge
          variant="outline"
          className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950/30 dark:text-warning-300"
        >
          Pending
        </Badge>
      ) : null}
      {row.approvalStatus === "REJECTED" ? (
        <Badge
          variant="outline"
          className="border-destructive/30 bg-destructive/10 text-destructive"
        >
          Declined
        </Badge>
      ) : null}
      {row.mustChangePassword ? (
        <span className="text-xs text-muted-foreground">
          Must change password
        </span>
      ) : null}
    </div>
  );
}

/**
 * All teachers · All ARAL tutors · ARAL volunteers · Pending teachers. Each tab
 * writes `?tab=` and keeps the search and filters; the stat group above the
 * table ignores it. Navigation goes through the list's own provider, so the
 * table shows its busy state while the new rows load.
 */
function TeacherListTabs({ basePath }: { basePath: string }) {
  const searchParams = useSearchParams();
  return (
    <ListTabs
      basePath={basePath}
      tabs={TEACHER_LIST_TABS}
      labels={TEACHER_LIST_TAB_LABELS}
      current={parseTeacherListTab(searchParams.get("tab") ?? undefined)}
      label="Teacher lists"
    />
  );
}

/**
 * Rows of the current page appear one after another, top to bottom, 100ms
 * apart (slowed from 50ms at the owner's request, 2026-11-26). Only the
 * page's own rows are fetched; the stagger is presentation. A new page, tab or
 * filter remounts the list (its Suspense key), so the reveal starts over; with
 * reduced motion every row shows at once.
 */
export const ROW_REVEAL =
  "animate-in fade-in-0 slide-in-from-bottom-1 duration-slow fill-mode-backwards motion-reduce:animate-none";
const ROW_REVEAL_STEP_MS = 100;

export function revealDelay(index: number): React.CSSProperties {
  return { animationDelay: `${index * ROW_REVEAL_STEP_MS}ms` };
}

function placeText(row: AccountRow, place: "school" | "districts"): string {
  if (place === "districts") {
    const districts = row.districtAdminDistricts ?? [];
    return districts.length > 0 ? districts.join(", ") : "No district assigned";
  }
  return row.school ? `${row.school.name} · ${row.school.schoolIdCode}` : "—";
}

export type AccountsTableProps = {
  rows: AccountRow[];
  list: AccountsTableList;
  /** The one role this page lists; there is no role picker. */
  role: ManagedAccountRole;
  /** The page's own route, so filters, sort and paging stay on it. */
  basePath: string;
  /** Contextual filters the page offers for this role (district, school, …). */
  filters: ListFilterField[];
};

/**
 * The roles with the toolbar (filter, sort, row spacing, columns, more) and the
 * profile side panel: Teachers, and School Heads and District Admins in the
 * same layout (owner requests 2026-11-27). Each keeps its own memory key, columns and export.
 */
const TOOLBAR_LISTS = {
  TEACHER: {
    list: "admin-teachers",
    noun: "teacher",
    columns: [
      { key: "school", label: "School" },
      { key: "designation", label: "Designation" },
    ] as readonly ListColumn[],
  },
  SCHOOL_HEAD: {
    list: "admin-school-heads",
    noun: "School Head",
    columns: [
      { key: "school", label: "School" },
      { key: "status", label: "Status" },
      { key: "designation", label: "Password" },
    ] as readonly ListColumn[],
  },
  DISTRICT_ADMIN: {
    list: "admin-district-admins",
    noun: "district admin",
    columns: [
      { key: "school", label: "Districts" },
      { key: "status", label: "Status" },
      { key: "designation", label: "Password" },
    ] as readonly ListColumn[],
  },
} as const;

/**
 * Thin wrapper so `useListNavigate`/`useListPending` inside the filter bar,
 * the busy region and the pager resolve to THIS table's own
 * `ListNavigationProvider` — a hook sees only ancestor context.
 */
export function AccountsTable(props: AccountsTableProps) {
  return (
    <ListNavigationProvider>
      <AccountsTableInner {...props} />
    </ListNavigationProvider>
  );
}

function AccountsTableInner({ rows, list, role, basePath, filters }: AccountsTableProps) {
  const copy = ROLE_COPY[role];
  const plural = copy.plural.toLowerCase();
  const active = describeActiveFilters(filters, list.q);
  const place = copy.place;
  const placeLabel = place === "districts" ? "Districts" : "School";
  // Teachers show their designation where other roles show the password state
  // (owner decision 2026-11-26). Reset and reveal stay in the row actions.
  const teachers = role === "TEACHER";
  const toolbar = role === "SUPER_ADMIN" ? null : TOOLBAR_LISTS[role];
  // Toolbar lists: a row click shows that person's profile and
  // controls in a panel beside the table, 7/10 table · 3/10 panel (owner
  // decisions 2026-11-26, 2026-11-27). The list remounts on page, tab and
  // filter changes, which clears the pick.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = toolbar ? (rows.find((r) => r.id === selectedId) ?? null) : null;
  const select = toolbar ? (row: AccountRow) => setSelectedId(row.id) : undefined;
  const hidden = useListHiddenColumns(toolbar?.list ?? "admin-accounts");
  // Only the toolbar lists have the column picker; the others show every column.
  const show = (column: string) => !toolbar || !hidden.includes(column);

  return (
    <div className={cn(toolbar && "grid gap-4 lg:grid-cols-10 lg:items-start")}>
      {/* The page wraps the cards and this table in one container
          (RoleAccountsPage). Search and filters sit in the table's title row. */}
      <section className={cn("min-w-0 space-y-3 overflow-hidden rounded-lg border border-border/60 bg-card", toolbar && "lg:col-span-7")}>
        {teachers ? <TeacherListTabs basePath={basePath} /> : null}
        <div className={cn("flex flex-wrap items-start gap-x-4 gap-y-2 px-3 sm:px-4", teachers ? "pt-2" : "pt-4")}>
          {/* Teachers: the tabs above name the list (owner decision 2026-11-26). */}
          {teachers ? null : (
            <h2 className="shrink-0 pt-2.5 text-base font-semibold lg:pt-1.5">
              {copy.plural}{" "}
              <span className="text-muted-foreground">
                ({list.totalCount.toLocaleString()})
              </span>
            </h2>
          )}
          <div role="search" aria-label={`Find ${plural}`} className="min-w-0 flex-1 basis-full sm:basis-0">
            <ListFilterBar
              basePath={basePath}
              q={list.q}
              resultCount={list.totalCount}
              searchLabel={`Search ${plural}`}
              labelVisible={false}
              searchPlaceholder={
                place === "school" ? "Name, email, or school…" : "Name, username, or email…"
              }
              fields={filters}
              sort={
                !toolbar && list.sort && list.sortOptions
                  ? { value: list.sort, options: list.sortOptions }
                  : undefined
              }
              toolbar={
                toolbar ? (
                  <ListToolbarControls
                    list={toolbar.list}
                    basePath={basePath}
                    sort={list.sort && list.sortOptions ? { value: list.sort, options: list.sortOptions } : undefined}
                    columns={toolbar.columns}
                    defaultPageSize={list.defaultPageSize ?? list.pageSize}
                    noun={plural}
                    // Passed straight to the prop: ListToolbarControls runs it
                    // through callAction, and the call-site check reads it here.
                    onExport={
                      role === "TEACHER"
                        ? exportAdminTeachersList
                        : role === "SCHOOL_HEAD"
                          ? exportAdminSchoolHeadsList
                          : exportAdminDistrictAdminsList
                    }
                  />
                ) : undefined
              }
            />
          </div>
          {list.totalCount > 0 ? (
            <div className="ml-auto">
              <ListPager
                basePath={basePath}
                page={list.page}
                pageSize={list.pageSize}
                totalPages={list.totalPages}
                totalCount={list.totalCount}
                noun={plural}
                part="nav"
              />
            </div>
          ) : null}
        </div>
        <ListBusyRegion
          label={plural}
          skeleton={<TableSectionSkeleton rows={20} columns={6} showToolbar={false} />}
        >
          {rows.length === 0 ? (
            <div className="px-4 pb-4">
              {list.totalCount > 0 ? (
                <PageOutOfRangeState
                  basePath={basePath}
                  page={list.page}
                  totalPages={list.totalPages}
                  totalCount={list.totalCount}
                  noun={plural}
                />
              ) : active.length > 0 ? (
                <EmptyState
                  title={`No ${plural} match`}
                  description={`Nothing matches ${active.join(" · ")}. Try a wider filter or clear them.`}
                  actionHref={basePath}
                  actionLabel="Clear filters"
                  icon={KeyRound}
                />
              ) : (
                <EmptyState
                  title={`No ${plural} yet`}
                  description={copy.emptyDescription}
                  actionHref={copy.emptyAction?.href}
                  actionLabel={copy.emptyAction?.label}
                  icon={KeyRound}
                />
              )}
            </div>
          ) : (
            <ResponsiveTable
              // Wide roster: the full table needs ~1300px of its own width.
              // Teachers have three columns and no actions, so 700px holds them;
              // School Heads and District Admins have four and no actions.
              breakpoint={teachers ? 700 : toolbar ? 900 : 1300}
              table={
                <ListTable list={toolbar?.list}>
                  <TableHeader className="[&_tr]:border-t [&_th]:h-8">
                    <TableRow>
                      <TableHead className="pl-4">Name</TableHead>
                      {place && show("school") ? <TableHead>{placeLabel}</TableHead> : null}
                      {teachers || !show("status") ? null : <TableHead>Status</TableHead>}
                      {show("designation") ? (
                        <TableHead className={cn(toolbar && "pr-4")}>
                          {teachers ? "Designation" : "Password"}
                        </TableHead>
                      ) : null}
                      {toolbar ? null : (
                        <TableHead className="pr-4">
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row, i) => (
                      <TableRow
                        key={row.id}
                        className={cn(ROW_REVEAL, select && "cursor-pointer")}
                        style={revealDelay(i)}
                        data-state={selected?.id === row.id ? "selected" : undefined}
                        onClick={select ? () => select(row) : undefined}
                      >
                        <TableCell className="max-w-72 pl-4">
                          <div className="flex min-w-0 items-center gap-2">
                            <UserAvatar
                              name={row.fullName}
                              avatarPath={row.avatarPath}
                              size={32}
                              variant="thumb"
                            />
                            {/* Sign-in sits under the name, the way the school
                                code sits under the school (owner decision 2026-11-26). */}
                            <div className="flex min-w-0 flex-col">
                              {select ? (
                                // The keyboard way to pick the row; the click bubbles to it.
                                <button
                                  type="button"
                                  aria-pressed={selected?.id === row.id}
                                  title={row.listingName}
                                  className="block min-w-0 truncate rounded-sm text-left font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {row.listingName}
                                </button>
                              ) : (
                                <CellText className="font-medium">{row.listingName}</CellText>
                              )}
                              <SignInLine row={row} />
                            </div>
                          </div>
                        </TableCell>
                        {!show("school") ? null : place === "school" ? (
                          <TableCell className="max-w-64 text-muted-foreground">
                            {row.school ? (
                              <div className="flex min-w-0 flex-col">
                                <CellText>{row.school.name}</CellText>
                                <span className="text-xs tabular-nums">{row.school.schoolIdCode}</span>
                              </div>
                            ) : (
                              <NoValue />
                            )}
                          </TableCell>
                        ) : place === "districts" ? (
                          <TableCell className="max-w-64 text-muted-foreground">
                            <CellText>{placeText(row, place)}</CellText>
                          </TableCell>
                        ) : null}
                        {teachers || !show("status") ? null : (
                          <TableCell>
                            <StatusCell row={row} />
                          </TableCell>
                        )}
                        {!show("designation") ? null : teachers ? (
                          // Teachers: status sits under the designation (owner decision 2026-11-26).
                          <TableCell className="max-w-56 pr-4">
                            <div className="flex min-w-0 flex-col items-start gap-1">
                              <span className="block w-full text-muted-foreground">
                                {row.designation ? <CellText>{row.designation}</CellText> : <NoValue />}
                              </span>
                              <StatusCell row={row} />
                            </div>
                          </TableCell>
                        ) : (
                          <TableCell className={cn(toolbar && "pr-4")}>
                            <PasswordCell row={row} />
                          </TableCell>
                        )}
                        {/* Toolbar lists: the controls live in the profile panel. */}
                        {toolbar ? null : (
                          <TableCell className="pr-4">
                            <RowActions>
                              <AccountRowActions row={row} />
                            </RowActions>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </ListTable>
              }
              stacked={
                <StackedList aria-label={plural}>
                  {rows.map((row, i) => (
                    <StackedRow
                      key={row.id}
                      className={ROW_REVEAL}
                      style={revealDelay(i)}
                      leading={
                        <UserAvatar
                          name={row.fullName}
                          avatarPath={row.avatarPath}
                          size={32}
                          variant="thumb"
                        />
                      }
                      title={row.listingName}
                      state={<StatusCell row={row} />}
                      meta={
                        place ? <span className="truncate">{placeText(row, place)}</span> : undefined
                      }
                      // Toolbar lists: a tap opens the profile with its controls.
                      onSelect={select ? () => select(row) : undefined}
                      selected={selected?.id === row.id}
                      details={
                        toolbar
                          ? undefined
                          : [
                              { label: "Sign-in", value: <SignInCell row={row} /> },
                              { label: "Password", value: <PasswordCell row={row} /> },
                            ]
                      }
                      // Three labelled buttons crushed the name to one letter on
                      // a phone, so they live in the expanded panel instead.
                      detailActions={
                        toolbar ? undefined : <AccountRowActions row={row} align="start" />
                      }
                    />
                  ))}
                </StackedList>
              }
            />
          )}
        </ListBusyRegion>
        {list.totalCount > 0 ? (
          <ListPager
            basePath={basePath}
            page={list.page}
            pageSize={list.pageSize}
            totalPages={list.totalPages}
            totalCount={list.totalCount}
            noun={plural}
            part="count"
          />
        ) : null}
      </section>
      {toolbar ? (
        <div className="min-w-0 lg:col-span-3 lg:self-stretch">
          <AccountProfileSidePanel row={selected} noun={toolbar.noun} onClose={() => setSelectedId(null)} />
        </div>
      ) : null}
    </div>
  );
}
