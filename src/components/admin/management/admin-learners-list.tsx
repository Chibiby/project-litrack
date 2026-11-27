"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/dashboard/empty-state";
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
} from "@/components/ui/table";
import { ResponsiveTable, StackedList, StackedRow } from "@/components/ui/responsive-table";
import {
  ListFilterBar,
  describeActiveFilters,
  type ListFilterField,
} from "@/components/admin/management/list-filter-bar";
import { ListPager, PageOutOfRangeState } from "@/components/admin/management/list-pager";
import { ListTabs } from "@/components/admin/management/list-tabs";
import { ListSidePanel } from "@/components/admin/management/list-side-panel";
import { ProgramBadges } from "@/components/admin/management/learners-directory";
import { AdminLearnerPanel } from "@/components/admin/management/admin-learner-panel";
import { LearnerFactsPanel } from "@/components/admin/management/learner-facts-panel";
import {
  ListTable,
  ListToolbarControls,
  useListHiddenColumns,
  type ListColumn,
  type ListExportResult,
} from "@/components/admin/management/list-toolbar";
import { ROW_REVEAL, revealDelay } from "@/components/admin/accounts-table";
import { GENDER_LABELS } from "@/lib/constants/enum-labels";
import {
  LEARNER_HUB_SORTS,
  LEARNER_LIST_TABS,
  LEARNER_LIST_TAB_LABELS,
  type LearnerHubSort,
  parseLearnerListTab,
} from "@/lib/learners/learner-list-tabs";
import type { LearnerHubRow } from "@/lib/admin/management";

const COLUMNS: readonly ListColumn[] = [
  { key: "grade", label: "Grade" },
  { key: "school", label: "School" },
  { key: "programs", label: "Programs" },
];

export type AdminLearnersListProps = {
  rows: LearnerHubRow[];
  list: {
    page: number;
    pageSize: number;
    defaultPageSize: number;
    totalPages: number;
    totalCount: number;
    q: string;
    sort: LearnerHubSort;
  };
  basePath: string;
  filters: ListFilterField[];
  /** The toolbar's memory key (rows per page, hidden columns). Defaults to the admin list's. */
  listKey?: string;
  /** "Export to Excel" in the toolbar's More menu; left out, the menu has no export. */
  onExport?: (params: Record<string, string>) => Promise<ListExportResult>;
  /** Drops the School column: a one-school list has nothing to tell apart. */
  hideSchool?: boolean;
  /**
   * The side panel from a server page, which cannot pass a function: "admin"
   * (default) is the full profile with Edit, "facts" the list row's facts only.
   */
  panel?: "admin" | "facts";
  /** The picked learner's view in the side panel, from a client host; wins over `panel`. */
  renderPanel?: (row: LearnerHubRow) => ReactNode;
  /** A status line under a learner's name, e.g. a waiting transfer request. */
  rowBadge?: (row: LearnerHubRow) => ReactNode;
  /** Row checkboxes, for a page that acts on several learners at once. */
  selection?: { selectedIds: ReadonlySet<string>; onChange: (next: Set<string>) => void };
  /** Drawn under the search row, e.g. "Transfer selected". */
  bulkActions?: ReactNode;
  /** Params that survive filter changes (a Super Admin's `schoolId` view context). */
  keepParams?: readonly string[];
  /** "Clear filters" target when the base path alone would lose the view context. */
  clearHref?: string;
  /** Empty-state line when the school or scope has no learner at all. */
  emptyDescription?: string;
};

/**
 * The admin learner list in the Teachers page's shape (owner decision
 * 2026-11-26): tabs over the table, search and filters in the table's title
 * row, and a click on a learner shows their whole profile, with Edit, in a
 * panel beside the table (7/10 table · 3/10 panel), a sheet on a phone.
 */
export function AdminLearnersList(props: AdminLearnersListProps) {
  return (
    <ListNavigationProvider>
      <AdminLearnersListInner {...props} />
    </ListNavigationProvider>
  );
}

function AdminLearnersListInner({
  rows,
  list,
  basePath,
  filters,
  listKey = "admin-learners",
  onExport,
  hideSchool = false,
  panel = "admin",
  renderPanel,
  rowBadge,
  selection,
  bulkActions,
  keepParams,
  clearHref,
  emptyDescription = "Learners appear here once a school adds them.",
}: AdminLearnersListProps) {
  const LIST = listKey;
  const columns = hideSchool ? COLUMNS.filter((c) => c.key !== "school") : COLUMNS;
  const searchParams = useSearchParams();
  const tab = parseLearnerListTab(searchParams.get("tab") ?? undefined) ?? "all";
  const active = describeActiveFilters(filters, list.q);
  // The list remounts on page, tab and filter changes, which clears the pick.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = rows.find((r) => r.id === selectedId) ?? null;
  const hidden = useListHiddenColumns(LIST);
  const show = (column: string) => !hidden.includes(column) && !(hideSchool && column === "school");
  const picked = selection ? rows.filter((r) => selection.selectedIds.has(r.id)).length : 0;
  const toggle = (id: string, on: boolean) => {
    if (!selection) return;
    const next = new Set(selection.selectedIds);
    if (on) next.add(id);
    else next.delete(id);
    selection.onChange(next);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-10 lg:items-start">
      <section className="min-w-0 space-y-3 overflow-hidden rounded-lg border border-border/60 bg-card lg:col-span-7">
        <ListTabs
          basePath={basePath}
          tabs={LEARNER_LIST_TABS}
          labels={LEARNER_LIST_TAB_LABELS}
          current={tab}
          label="Learner lists"
        />
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 px-3 pt-2 sm:px-4">
          <div role="search" aria-label="Find learners" className="min-w-0 flex-1 basis-full sm:basis-0">
            <ListFilterBar
              basePath={basePath}
              q={list.q}
              resultCount={list.totalCount}
              searchLabel="Search learners"
              labelVisible={false}
              searchPlaceholder="Learner name…"
              fields={filters}
              keepParams={keepParams}
              toolbar={
                <ListToolbarControls
                  list={LIST}
                  basePath={basePath}
                  sort={{
                    value: list.sort,
                    options: hideSchool
                      ? LEARNER_HUB_SORTS.options.filter((o) => o.value !== "school")
                      : LEARNER_HUB_SORTS.options,
                  }}
                  columns={columns}
                  defaultPageSize={list.defaultPageSize}
                  noun="learners"
                  onExport={onExport}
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
                noun="learners"
                part="nav"
              />
            </div>
          ) : null}
        </div>
        {bulkActions ? <div className="flex flex-wrap items-center gap-2 px-3 sm:px-4">{bulkActions}</div> : null}
        <ListBusyRegion
          label="learners"
          skeleton={<TableSectionSkeleton rows={20} columns={5} showToolbar={false} />}
        >
          {rows.length === 0 ? (
            <div className="px-4 pb-4">
              {list.totalCount > 0 ? (
                <PageOutOfRangeState
                  basePath={basePath}
                  page={list.page}
                  totalPages={list.totalPages}
                  totalCount={list.totalCount}
                  noun="learners"
                />
              ) : active.length > 0 ? (
                <EmptyState
                  title="No learners match"
                  description={`Nothing matches ${active.join(" · ")}. Try a wider filter or clear them.`}
                  actionHref={clearHref ?? basePath}
                  actionLabel="Clear filters"
                  icon={GraduationCap}
                />
              ) : (
                <EmptyState
                  title={tab === "removed" ? "No removed learners" : "No learners yet"}
                  description={
                    tab === "removed"
                      ? "Learners a school removes appear here."
                      : emptyDescription
                  }
                  icon={GraduationCap}
                />
              )}
            </div>
          ) : (
            <ResponsiveTable
              table={
                <ListTable list={LIST}>
                  <TableHeader className="[&_tr]:border-t [&_th]:h-8">
                    <TableRow>
                      {selection ? (
                        <TableHead className="w-10 pl-4">
                          <Checkbox
                            checked={picked > 0 && picked === rows.length ? true : picked > 0 ? "indeterminate" : false}
                            onCheckedChange={(v) =>
                              selection.onChange(v === true ? new Set(rows.map((r) => r.id)) : new Set())
                            }
                            aria-label="Select all learners on this page"
                          />
                        </TableHead>
                      ) : null}
                      <TableHead className={selection ? undefined : "pl-4"}>Name</TableHead>
                      {show("grade") ? <TableHead>Grade</TableHead> : null}
                      {show("school") ? <TableHead>School</TableHead> : null}
                      {show("programs") ? <TableHead className="pr-4">Programs</TableHead> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row, i) => (
                      <TableRow
                        key={row.id}
                        className={cn(ROW_REVEAL, "cursor-pointer")}
                        style={revealDelay(i)}
                        data-state={selected?.id === row.id ? "selected" : undefined}
                        onClick={() => setSelectedId(row.id)}
                      >
                        {selection ? (
                          <TableCell className="w-10 pl-4" onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={selection.selectedIds.has(row.id)}
                              onCheckedChange={(v) => toggle(row.id, v === true)}
                              aria-label={`Select ${row.listingName}`}
                            />
                          </TableCell>
                        ) : null}
                        <TableCell className={cn("max-w-72", !selection && "pl-4")}>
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
                            <span className="text-xs text-muted-foreground">{GENDER_LABELS[row.gender]}</span>
                            {rowBadge?.(row)}
                          </div>
                        </TableCell>
                        {show("grade") ? (
                        <TableCell className="max-w-48">
                          <div className="flex min-w-0 flex-col">
                            <span className="whitespace-nowrap">{row.gradeLabel}</span>
                            <span className="text-xs text-muted-foreground">
                              {row.sectionName ? <CellText>{row.sectionName}</CellText> : <NoValue />}
                            </span>
                          </div>
                        </TableCell>
                        ) : null}
                        {show("school") ? (
                          <TableCell className="max-w-64 text-muted-foreground">
                            <CellText>{row.school.name}</CellText>
                          </TableCell>
                        ) : null}
                        {show("programs") ? (
                          <TableCell className="pr-4">
                            <div className="flex flex-wrap items-center gap-1">
                              <ProgramBadges row={row} />
                              {row.archived ? <Badge variant="outline">Removed</Badge> : null}
                            </div>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </ListTable>
              }
              stacked={
                <StackedList aria-label="Learners">
                  {rows.map((row, i) => (
                    <StackedRow
                      key={row.id}
                      className={ROW_REVEAL}
                      style={revealDelay(i)}
                      title={row.listingName}
                      leading={
                        selection ? (
                          // The row opens the panel on click; the box only ticks.
                          <span onClick={(e) => e.stopPropagation()}>
                            <Checkbox
                              checked={selection.selectedIds.has(row.id)}
                              onCheckedChange={(v) => toggle(row.id, v === true)}
                              aria-label={`Select ${row.listingName}`}
                            />
                          </span>
                        ) : undefined
                      }
                      onSelect={() => setSelectedId(row.id)}
                      selected={selected?.id === row.id}
                      state={
                        <span className="font-medium text-foreground">
                          {row.gradeLabel}
                          {row.sectionName ? ` · ${row.sectionName}` : ""}
                        </span>
                      }
                      meta={
                        <>
                          {row.isAral || row.isIp ? <ProgramBadges row={row} /> : null}
                          {row.archived ? <Badge variant="outline">Removed</Badge> : null}
                          {rowBadge?.(row)}
                        </>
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
            noun="learners"
            part="count"
          />
        ) : null}
      </section>
      <div className="min-w-0 lg:col-span-3 lg:self-stretch">
        <ListSidePanel noun="learner" title={selected?.fullName ?? null} onClose={() => setSelectedId(null)}>
          {selected ? (
            renderPanel ? (
              <div key={selected.id}>{renderPanel(selected)}</div>
            ) : panel === "facts" ? (
              <LearnerFactsPanel key={selected.id} row={selected} showSchool={!hideSchool} />
            ) : (
              <AdminLearnerPanel key={selected.id} row={selected} />
            )
          ) : null}
        </ListSidePanel>
      </div>
    </div>
  );
}
