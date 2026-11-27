"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { UserAvatar } from "@/components/user-avatar";
import { ListNavigationProvider } from "@/components/nav/list-navigation";
import { ListBusyRegion, TableSectionSkeleton } from "@/components/loading";
import { TableBody, TableCell, TableHead, TableHeader, TableRow, CellText, NoValue } from "@/components/ui/table";
import { ResponsiveTable, StackedList, StackedRow } from "@/components/ui/responsive-table";
import {
  ListFilterBar,
  describeActiveFilters,
  type ListFilterField,
} from "@/components/admin/management/list-filter-bar";
import { ListPager, PageOutOfRangeState } from "@/components/admin/management/list-pager";
import { ListTabs } from "@/components/admin/management/list-tabs";
import { ListSidePanel } from "@/components/admin/management/list-side-panel";
import { ListTable, ListToolbarControls, useListHiddenColumns, type ListColumn } from "@/components/admin/management/list-toolbar";
import { ROW_REVEAL, revealDelay } from "@/components/admin/accounts-table";
import { TEACHER_LIST_TABS, TEACHER_LIST_TAB_LABELS, parseTeacherListTab } from "@/lib/teachers/teacher-filters";
import { exportDistrictTeachersList } from "@/lib/actions/scoped-list-export";
import type { DistrictTeacherRow } from "@/lib/admin/management";
import type { SortOption } from "@/lib/sort/registry";
import type { AccountListSort } from "@/lib/admin/accounts";

/** The toolbar's memory key for this list. */
const LIST = "district-teachers";
const COLUMNS: readonly ListColumn[] = [
  { key: "school", label: "School" },
  { key: "designation", label: "Designation" },
];

type Props = {
  rows: DistrictTeacherRow[];
  filters: ListFilterField[];
  basePath: string;
  list: {
    page: number;
    pageSize: number;
    defaultPageSize: number;
    totalPages: number;
    totalCount: number;
    q: string;
    sort: AccountListSort;
    sortOptions: readonly SortOption<AccountListSort>[];
  };
};

function StatusBadge({ row }: { row: DistrictTeacherRow }) {
  if (row.approvalStatus === "PENDING") {
    return (
      <Badge
        variant="outline"
        className="border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-800 dark:bg-warning-950/30 dark:text-warning-300"
      >
        Pending
      </Badge>
    );
  }
  if (row.approvalStatus === "REJECTED") {
    return (
      <Badge variant="outline" className="border-destructive/30 bg-destructive/10 text-destructive">
        Declined
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className={
        row.isActive
          ? "border-success-200 bg-success-50 text-success-700 dark:border-success-800 dark:bg-success-950/30 dark:text-success-300"
          : "border-border bg-muted text-muted-foreground"
      }
    >
      <span className={cn("mr-1 size-1.5 rounded-full", row.isActive ? "bg-success-500" : "bg-muted-foreground")} />
      {row.isActive ? "Active" : "Inactive"}
    </Badge>
  );
}

function advisoryText(row: DistrictTeacherRow): string | null {
  if (row.advisoryMode === "FLOATING") return "Floating (no advisory)";
  return row.advisory.length > 0 ? row.advisory.join(", ") : null;
}

/** The picked teacher, from the list row alone: no sign-in, password or contact data. */
function TeacherPanel({ row }: { row: DistrictTeacherRow }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={row.listingName} avatarPath={row.avatarPath} size={56} variant="full" />
        <div className="min-w-0 space-y-1">
          <h2 className="truncate text-base font-semibold">{row.listingName}</h2>
          <StatusBadge row={row} />
        </div>
      </div>
      <Separator />
      <section className="space-y-2 text-sm">
        <h3 className="font-semibold text-foreground">Profile</h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-muted-foreground [&_dd]:min-w-0 [&_dd]:break-words [&_dd]:text-foreground">
          <dt>School</dt>
          <dd>{row.school?.name ?? "—"}</dd>
          <dt>Designation</dt>
          <dd>{row.designation ?? "—"}</dd>
          <dt>Advisory</dt>
          <dd>{advisoryText(row) ?? "—"}</dd>
        </dl>
      </section>
      <p className="text-xs text-muted-foreground">
        Sign-in, approval and advisory changes stay with the School Head and the division office.
      </p>
    </div>
  );
}

/**
 * A district admin's teacher list in the division Teachers page's shape:
 * tabs over the table, search and the toolbar in its title row, and a click
 * on a teacher shows their details in a panel beside it. Read-only: nothing
 * here touches an account.
 */
export function DistrictTeachersList(props: Props) {
  return (
    <ListNavigationProvider>
      <Inner {...props} />
    </ListNavigationProvider>
  );
}

function Inner({ rows, filters, basePath, list }: Props) {
  const searchParams = useSearchParams();
  const tab = parseTeacherListTab(searchParams.get("tab") ?? undefined);
  const active = describeActiveFilters(filters, list.q);
  // The list remounts on page, tab and filter changes, which clears the pick.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = rows.find((r) => r.id === selectedId) ?? null;
  const hidden = useListHiddenColumns(LIST);
  const show = (column: string) => !hidden.includes(column);

  return (
    <div className="grid gap-4 lg:grid-cols-10 lg:items-start">
      <section className="min-w-0 space-y-3 overflow-hidden rounded-lg border border-border/60 bg-card lg:col-span-7">
        <ListTabs basePath={basePath} tabs={TEACHER_LIST_TABS} labels={TEACHER_LIST_TAB_LABELS} current={tab} label="Teacher lists" />
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 px-3 pt-2 sm:px-4">
          <div role="search" aria-label="Find teachers" className="min-w-0 flex-1 basis-full sm:basis-0">
            <ListFilterBar
              basePath={basePath}
              q={list.q}
              resultCount={list.totalCount}
              searchLabel="Search teachers"
              labelVisible={false}
              searchPlaceholder="Teacher or school name…"
              fields={filters}
              toolbar={
                <ListToolbarControls
                  list={LIST}
                  basePath={basePath}
                  sort={{ value: list.sort, options: list.sortOptions }}
                  columns={COLUMNS}
                  defaultPageSize={list.defaultPageSize}
                  noun="teachers"
                  onExport={exportDistrictTeachersList}
                />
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
                noun="teachers"
                part="nav"
              />
            </div>
          ) : null}
        </div>
        <ListBusyRegion label="teachers" skeleton={<TableSectionSkeleton rows={20} columns={4} showToolbar={false} />}>
          {rows.length === 0 ? (
            <div className="px-4 pb-4">
              {list.totalCount > 0 ? (
                <PageOutOfRangeState
                  basePath={basePath}
                  page={list.page}
                  totalPages={list.totalPages}
                  totalCount={list.totalCount}
                  noun="teachers"
                />
              ) : active.length > 0 ? (
                <EmptyState
                  title="No teachers match"
                  description={`Nothing matches ${active.join(" · ")}. Try a wider filter or clear them.`}
                  actionHref={basePath}
                  actionLabel="Clear filters"
                  icon={Users}
                />
              ) : (
                <EmptyState title="No teachers yet" description="Teachers appear here once they join your schools." icon={Users} />
              )}
            </div>
          ) : (
            <ResponsiveTable
              table={
                <ListTable list={LIST}>
                  <TableHeader className="[&_tr]:border-t [&_th]:h-8">
                    <TableRow>
                      <TableHead className="pl-4">Name</TableHead>
                      {show("school") ? <TableHead>School</TableHead> : null}
                      {show("designation") ? <TableHead className="pr-4">Designation</TableHead> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row, i) => {
                      const advisory = advisoryText(row);
                      return (
                        <TableRow
                          key={row.id}
                          className={cn(ROW_REVEAL, "cursor-pointer")}
                          style={revealDelay(i)}
                          data-state={selected?.id === row.id ? "selected" : undefined}
                          onClick={() => setSelectedId(row.id)}
                        >
                          <TableCell className="max-w-72 pl-4">
                            <div className="flex min-w-0 items-center gap-2">
                              <UserAvatar name={row.listingName} avatarPath={row.avatarPath} size={32} variant="thumb" />
                              <div className="flex min-w-0 flex-col">
                                {/* The keyboard way to pick the row; the click bubbles to it. */}
                                <button
                                  type="button"
                                  aria-pressed={selected?.id === row.id}
                                  title={row.listingName}
                                  className="block min-w-0 truncate rounded-sm text-left font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {row.listingName}
                                </button>
                                {/* The advisory sits where the division list shows the sign-in. */}
                                <span className="truncate text-xs text-muted-foreground" title={advisory ?? undefined}>
                                  {advisory ?? "No advisory"}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                          {show("school") ? (
                            <TableCell className="max-w-64 text-muted-foreground">
                              {row.school ? <CellText>{row.school.name}</CellText> : <NoValue />}
                            </TableCell>
                          ) : null}
                          {show("designation") ? (
                            <TableCell className="max-w-56 pr-4">
                              <div className="flex min-w-0 flex-col items-start gap-1">
                                <span className="block w-full text-muted-foreground">
                                  {row.designation ? <CellText>{row.designation}</CellText> : <NoValue />}
                                </span>
                                <StatusBadge row={row} />
                              </div>
                            </TableCell>
                          ) : null}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </ListTable>
              }
              stacked={
                <StackedList aria-label="Teachers">
                  {rows.map((row, i) => (
                    <StackedRow
                      key={row.id}
                      className={ROW_REVEAL}
                      style={revealDelay(i)}
                      leading={<UserAvatar name={row.listingName} avatarPath={row.avatarPath} size={32} variant="thumb" />}
                      title={row.listingName}
                      state={<StatusBadge row={row} />}
                      meta={<span className="truncate">{row.school?.name ?? "No school"}</span>}
                      onSelect={() => setSelectedId(row.id)}
                      selected={selected?.id === row.id}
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
            noun="teachers"
            part="count"
          />
        ) : null}
      </section>
      <div className="min-w-0 lg:col-span-3 lg:self-stretch">
        <ListSidePanel noun="teacher" title={selected?.listingName ?? null} onClose={() => setSelectedId(null)}>
          {selected ? <TeacherPanel key={selected.id} row={selected} /> : null}
        </ListSidePanel>
      </div>
    </div>
  );
}
