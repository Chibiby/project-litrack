"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { PageNavLink } from "@/components/ui/page-slide";
import { UserAvatar } from "@/components/user-avatar";
import { EmptyState } from "@/components/dashboard/empty-state";
import { ListNavigationProvider } from "@/components/nav/list-navigation";
import { ListBusyRegion, TableSectionSkeleton } from "@/components/loading";
import {
  Table,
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
import { ROW_REVEAL, revealDelay } from "@/components/admin/accounts-table";
import { GENDER_LABELS } from "@/lib/constants/enum-labels";
import {
  LEARNER_LIST_TABS,
  LEARNER_LIST_TAB_LABELS,
  parseLearnerListTab,
} from "@/lib/learners/learner-list-tabs";
import type { LearnerHubRow } from "@/lib/admin/management";

export type AdminLearnersListProps = {
  rows: LearnerHubRow[];
  list: { page: number; pageSize: number; totalPages: number; totalCount: number; q: string };
  basePath: string;
  filters: ListFilterField[];
  /** The full profile lives at `${profileHrefBase}/${id}`. */
  profileHrefBase: string;
};

/** What the side panel shows for the picked learner, from the row alone (no extra fetch). */
function LearnerPanel({ row, href }: { row: LearnerHubRow; href: string }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={row.fullName} avatarPath={null} size={56} variant="full" />
        <div className="min-w-0 space-y-0.5">
          <h2 className="truncate text-base font-semibold">{row.fullName}</h2>
          <p className="truncate text-sm text-muted-foreground">
            {row.gradeLabel}
            {row.sectionName ? ` · ${row.sectionName}` : ""}
          </p>
        </div>
      </div>
      {/* Edit and the full record live on the profile page. */}
      <Button asChild size="sm" variant="outline">
        <PageNavLink dir="forward" href={href}>
          Open full profile <ChevronRight aria-hidden className="size-4" />
        </PageNavLink>
      </Button>
      <Separator />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
        <dt>Status</dt>
        <dd>{row.archived ? <Badge variant="outline">Removed</Badge> : "On the roll"}</dd>
        <dt>Grade</dt>
        <dd>{row.gradeLabel}</dd>
        <dt>Section</dt>
        <dd>{row.sectionName ?? "—"}</dd>
        <dt>School</dt>
        <dd className="min-w-0 break-words">{row.school.name}</dd>
        <dt>Sex</dt>
        <dd>{GENDER_LABELS[row.gender]}</dd>
        <dt>Programs</dt>
        <dd>
          <ProgramBadges row={row} />
        </dd>
      </dl>
    </div>
  );
}

/**
 * The admin learner list in the Teachers page's shape (owner decision
 * 2026-11-26): tabs over the table, search and filters in the table's title
 * row, and a click on a learner shows them in a panel beside the table
 * (7/10 table · 3/10 panel), a sheet on a phone.
 */
export function AdminLearnersList(props: AdminLearnersListProps) {
  return (
    <ListNavigationProvider>
      <AdminLearnersListInner {...props} />
    </ListNavigationProvider>
  );
}

function AdminLearnersListInner({ rows, list, basePath, filters, profileHrefBase }: AdminLearnersListProps) {
  const searchParams = useSearchParams();
  const tab = parseLearnerListTab(searchParams.get("tab") ?? undefined) ?? "all";
  const active = describeActiveFilters(filters, list.q);
  // The list remounts on page, tab and filter changes, which clears the pick.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = rows.find((r) => r.id === selectedId) ?? null;
  const hrefFor = (row: LearnerHubRow) => `${profileHrefBase}/${encodeURIComponent(row.id)}`;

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
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 px-3 sm:px-4">
          <div role="search" aria-label="Find learners" className="min-w-0 flex-1 basis-full sm:basis-0">
            <ListFilterBar
              basePath={basePath}
              q={list.q}
              resultCount={list.totalCount}
              searchLabel="Search learners"
              labelVisible={false}
              searchPlaceholder="Learner name…"
              fields={filters}
            />
          </div>
          <span className="ml-auto text-xs text-muted-foreground sm:pt-3 lg:pt-2">
            Page {list.page} of {list.totalPages}
          </span>
        </div>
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
                  actionHref={basePath}
                  actionLabel="Clear filters"
                  icon={GraduationCap}
                />
              ) : (
                <EmptyState
                  title={tab === "removed" ? "No removed learners" : "No learners yet"}
                  description={
                    tab === "removed"
                      ? "Learners a school removes appear here."
                      : "Learners appear here once a school adds them."
                  }
                  icon={GraduationCap}
                />
              )}
            </div>
          ) : (
            <ResponsiveTable
              table={
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">Name</TableHead>
                      <TableHead>Grade</TableHead>
                      <TableHead>School</TableHead>
                      <TableHead className="pr-4">Programs</TableHead>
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
                        <TableCell className="max-w-72 pl-4">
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
                          </div>
                        </TableCell>
                        <TableCell className="max-w-48">
                          <div className="flex min-w-0 flex-col">
                            <span className="whitespace-nowrap">{row.gradeLabel}</span>
                            <span className="text-xs text-muted-foreground">
                              {row.sectionName ? <CellText>{row.sectionName}</CellText> : <NoValue />}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="max-w-64 text-muted-foreground">
                          <CellText>{row.school.name}</CellText>
                        </TableCell>
                        <TableCell className="pr-4">
                          <div className="flex flex-wrap items-center gap-1">
                            <ProgramBadges row={row} />
                            {row.archived ? <Badge variant="outline">Removed</Badge> : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              }
              stacked={
                <StackedList aria-label="Learners">
                  {rows.map((row, i) => (
                    <StackedRow
                      key={row.id}
                      className={ROW_REVEAL}
                      style={revealDelay(i)}
                      title={row.listingName}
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
          />
        ) : null}
      </section>
      <div className="min-w-0 lg:col-span-3 lg:self-stretch">
        <ListSidePanel noun="learner" title={selected?.fullName ?? null} onClose={() => setSelectedId(null)}>
          {selected ? <LearnerPanel key={selected.id} row={selected} href={hrefFor(selected)} /> : null}
        </ListSidePanel>
      </div>
    </div>
  );
}
