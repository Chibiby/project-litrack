"use client";

import { useState } from "react";
import { UserCog } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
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
import { ListLayout } from "@/components/admin/management/list-layout";
import { ListTable, ListToolbarControls, useListHiddenColumns, type ListColumn } from "@/components/admin/management/list-toolbar";
import { exportDistrictSchoolHeadsList } from "@/lib/actions/scoped-list-export";
import type { DistrictSchoolHeadRow } from "@/lib/admin/management";
import type { SortOption } from "@/lib/sort/registry";
import type { AccountListSort } from "@/lib/admin/accounts";

/** The toolbar's memory key for this list. */
const LIST = "district-school-heads";
const COLUMNS: readonly ListColumn[] = [
  { key: "school", label: "School" },
  { key: "signIn", label: "Last sign-in" },
];

type Props = {
  rows: DistrictSchoolHeadRow[];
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

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge
      variant="outline"
      className={
        active
          ? "border-success-200 bg-success-50 text-success-700 dark:border-success-800 dark:bg-success-950/30 dark:text-success-300"
          : "border-border bg-muted text-muted-foreground"
      }
    >
      <span className={cn("mr-1 size-1.5 rounded-full", active ? "bg-success-500" : "bg-muted-foreground")} />
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}

function lastSignIn(row: DistrictSchoolHeadRow): string {
  return row.lastLoginAt ? formatDate(row.lastLoginAt) : "Never";
}

/** The picked School Head, from the list row alone: no sign-in, password or contact data. */
function SchoolHeadPanel({ row }: { row: DistrictSchoolHeadRow }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={row.listingName} avatarPath={row.avatarPath} size={56} variant="full" />
        <div className="min-w-0 space-y-1">
          <h2 className="truncate text-base font-semibold">{row.listingName}</h2>
          <StatusBadge active={row.isActive} />
        </div>
      </div>
      <Separator />
      <section className="space-y-2 text-sm">
        <h3 className="font-semibold text-foreground">Profile</h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-muted-foreground [&_dd]:min-w-0 [&_dd]:break-words [&_dd]:text-foreground">
          <dt>School</dt>
          <dd>{row.school?.name ?? "—"}</dd>
          <dt>School ID</dt>
          <dd>{row.school?.schoolIdCode ?? "—"}</dd>
          <dt>District</dt>
          <dd>{row.school?.district ?? "—"}</dd>
          <dt>Last sign-in</dt>
          <dd>{lastSignIn(row)}</dd>
          <dt>Profiling</dt>
          <dd>{row.profileCompleted ? "Done" : "Not done"}</dd>
        </dl>
      </section>
      <p className="text-xs text-muted-foreground">
        Sign-in and password changes stay with the division office.
      </p>
    </div>
  );
}

/**
 * A district admin's School Heads list in the division School Heads page's
 * shape: search and the toolbar in its title row, and a click on a School Head
 * shows their details in a panel beside it. Read-only: nothing here touches an
 * account.
 */
export function DistrictSchoolHeadsList(props: Props) {
  return (
    <ListNavigationProvider>
      <Inner {...props} />
    </ListNavigationProvider>
  );
}

function Inner({ rows, filters, basePath, list }: Props) {
  const active = describeActiveFilters(filters, list.q);
  // The list remounts on page and filter changes, which clears the pick.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = rows.find((r) => r.id === selectedId) ?? null;
  const hidden = useListHiddenColumns(LIST);
  const show = (column: string) => !hidden.includes(column);
  const pager = (part: "nav" | "count") =>
    list.totalCount > 0 ? (
      <ListPager
        basePath={basePath}
        page={list.page}
        pageSize={list.pageSize}
        totalPages={list.totalPages}
        totalCount={list.totalCount}
        noun="School Heads"
        part={part}
      />
    ) : null;

  return (
    <ListLayout
      search={
        <div role="search" aria-label="Find School Heads">
          <ListFilterBar
            basePath={basePath}
            q={list.q}
            resultCount={list.totalCount}
            searchLabel="Search School Heads"
            labelVisible={false}
            searchPlaceholder="Name, school or School ID…"
            fields={filters}
            toolbar={
              <ListToolbarControls
                list={LIST}
                basePath={basePath}
                sort={{ value: list.sort, options: list.sortOptions }}
                columns={COLUMNS}
                defaultPageSize={list.defaultPageSize}
                noun="School Heads"
                onExport={exportDistrictSchoolHeadsList}
              />
            }
          />
        </div>
      }
      pager={pager("nav")}
      footer={pager("count")}
      preview={{
        noun: "School Head",
        title: selected?.listingName ?? null,
        onClose: () => setSelectedId(null),
        content: selected ? <SchoolHeadPanel key={selected.id} row={selected} /> : null,
      }}
    >
      <ListBusyRegion label="School Heads" skeleton={<TableSectionSkeleton rows={20} columns={3} showToolbar={false} />}>
        {rows.length === 0 ? (
          <div className="px-4 pb-4">
            {list.totalCount > 0 ? (
              <PageOutOfRangeState
                basePath={basePath}
                page={list.page}
                totalPages={list.totalPages}
                totalCount={list.totalCount}
                noun="School Heads"
              />
            ) : active.length > 0 ? (
              <EmptyState
                title="No School Heads match"
                description={`Nothing matches ${active.join(" · ")}. Try a wider filter or clear them.`}
                actionHref={basePath}
                actionLabel="Clear filters"
                icon={UserCog}
              />
            ) : (
              <EmptyState
                title="No School Heads yet"
                description="School Heads appear here once the division office sets up your schools."
                icon={UserCog}
              />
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
                    {show("signIn") ? <TableHead className="pr-4">Last sign-in</TableHead> : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer"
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
                            <span className="truncate text-xs text-muted-foreground">
                              {row.school?.district ?? "No district"}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      {show("school") ? (
                        <TableCell className="max-w-64 text-muted-foreground">
                          {row.school ? <CellText>{row.school.name}</CellText> : <NoValue />}
                        </TableCell>
                      ) : null}
                      {show("signIn") ? (
                        <TableCell className="pr-4">
                          <div className="flex min-w-0 flex-col items-start gap-1">
                            <span className="whitespace-nowrap text-muted-foreground">{lastSignIn(row)}</span>
                            <StatusBadge active={row.isActive} />
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))}
                </TableBody>
              </ListTable>
            }
            stacked={
              <StackedList aria-label="School Heads">
                {rows.map((row) => (
                  <StackedRow
                    key={row.id}
                    leading={<UserAvatar name={row.listingName} avatarPath={row.avatarPath} size={32} variant="thumb" />}
                    title={row.listingName}
                    state={<StatusBadge active={row.isActive} />}
                    meta={
                      <span className="truncate">
                        {row.school?.name ?? "No school"} · {row.lastLoginAt ? `Signed in ${lastSignIn(row)}` : "Never signed in"}
                      </span>
                    }
                    onSelect={() => setSelectedId(row.id)}
                    selected={selected?.id === row.id}
                  />
                ))}
              </StackedList>
            }
          />
        )}
      </ListBusyRegion>
    </ListLayout>
  );
}
