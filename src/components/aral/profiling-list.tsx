"use client";

import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { EmptyState } from "@/components/dashboard";
import { ListBusyRegion, TableSectionSkeleton } from "@/components/loading";
import { LearnerPagination } from "@/components/learners/learner-pagination";
import { ListLayout } from "@/components/admin/management/list-layout";
import { AralUpdateForm, type AralProfileDefaults } from "@/components/forms/aral-update-form";
import { ARAL_PROFILING_HREF } from "@/lib/nav/nav-config";
import type { ProfilingStatusFilter } from "@/lib/aral/profiling-stats";
import { cn } from "@/lib/utils";

export type ProfilingListRow = {
  id: string;
  fullName: string;
  gradeLabel: string;
  sectionName: string | null;
  done: boolean;
  lastUpdatedDisplay: string;
  /** The saved Sections C to E, or null when the profile is still pending. */
  profile: AralProfileDefaults | null;
};

const HEAD_CLASS =
  "whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-muted-foreground";

const PILL_CLASS =
  "inline-flex items-center whitespace-nowrap rounded-sm bg-muted px-2 py-0.5 text-xs text-muted-foreground";

function ProfileStatusBadge({ done }: { done: boolean }) {
  return (
    <Badge variant={done ? "violet" : "outline"} className="shrink-0">
      {done ? "Completed" : "Pending"}
    </Badge>
  );
}

/**
 * ARAL Profiling in the Learners list's shape (owner request 2026-12-07): the
 * status tabs and toolbar inside the list card, the table, and a Preview panel
 * beside it. Picking a learner opens their profile form in the panel, with its
 * own Save button; on a phone the panel is a sheet. Rows are numbered by
 * absolute position across pages.
 */
export function ProfilingList({
  rows,
  tabs,
  toolbar,
  totalCount,
  page,
  pageSize,
  totalPages,
  status,
  canEdit,
  schoolIdParam,
  q,
  sectionParam,
}: {
  rows: ProfilingListRow[];
  tabs: ReactNode;
  toolbar: ReactNode;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  status: ProfilingStatusFilter;
  canEdit: boolean;
  schoolIdParam?: string;
  q?: string;
  sectionParam?: string;
}) {
  const [previewId, setPreviewId] = useState<string | null>(null);
  // A saved learner can leave the list (the Pending tab); the panel closes with it.
  const preview = rows.find((r) => r.id === previewId) ?? null;
  const rowNumber = (i: number) => (page - 1) * pageSize + i + 1;

  /** The row's one job, so it stays visible: open the profile in the panel. */
  const profileAction = (r: ProfilingListRow, className?: string) => (
    <Button
      type="button"
      size="sm"
      variant={r.done ? "outline" : "default"}
      className={className}
      onClick={(e) => {
        e.stopPropagation();
        setPreviewId(r.id);
      }}
    >
      {canEdit ? (r.done ? "Update profile" : "Complete profile") : "View profile"}
    </Button>
  );

  return (
    <ListLayout
      tabs={tabs}
      search={toolbar}
      footer={
        <LearnerPagination
          basePath={ARAL_PROFILING_HREF}
          page={page}
          totalPages={totalPages}
          searchParams={{
            status: status !== "all" ? status : undefined,
            schoolId: schoolIdParam,
            q: q || undefined,
            section: sectionParam,
          }}
        />
      }
      preview={{
        noun: "learner",
        title: preview?.fullName ?? null,
        onClose: () => setPreviewId(null),
        content: preview ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-base font-semibold" title={preview.fullName}>
                {preview.fullName}
              </p>
              <ProfileStatusBadge done={preview.done} />
            </div>
            <p className="text-xs text-muted-foreground">
              {preview.gradeLabel}
              {preview.sectionName ? ` - ${preview.sectionName}` : ""} · Updated{" "}
              {preview.lastUpdatedDisplay}
            </p>
            <AralUpdateForm
              key={preview.id}
              learnerId={preview.id}
              defaultValues={preview.profile ?? undefined}
              readOnly={!canEdit}
              compact
              onSaved={() => undefined}
              onCancel={() => setPreviewId(null)}
            />
          </div>
        ) : null,
      }}
    >
      <ListBusyRegion
        label="profiles"
        skeleton={<TableSectionSkeleton rows={8} columns={canEdit ? 7 : 6} showToolbar={false} />}
      >
        {totalCount === 0 ? (
          <div className="px-4 pb-4">
            <EmptyState
              title={
                status === "pending"
                  ? "Every ARAL learner has a profile"
                  : status === "completed"
                    ? "No completed profiles yet"
                    : "No ARAL learners"
              }
              description={
                status === "all"
                  ? "Learners you teach in the ARAL program appear here."
                  : "Switch tabs or clear a filter to see the other learners."
              }
            />
          </div>
        ) : (
          <ResponsiveTable
            breakpoint={900}
            table={
              <Table>
                <TableHeader className="[&_tr]:border-t [&_th]:h-8">
                  <TableRow>
                    <TableHead numeric className={cn(HEAD_CLASS, "w-10 pl-4")}>#</TableHead>
                    <TableHead className={HEAD_CLASS}>Learner</TableHead>
                    <TableHead className={HEAD_CLASS}>Grade</TableHead>
                    <TableHead className={HEAD_CLASS}>Profile Status</TableHead>
                    <TableHead className={HEAD_CLASS}>Last Updated</TableHead>
                    <TableHead className={HEAD_CLASS}>
                      <span className="sr-only">Action</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r, i) => (
                    <TableRow
                      key={r.id}
                      data-state={preview?.id === r.id ? "selected" : undefined}
                      className="cursor-pointer"
                      onClick={() => setPreviewId(r.id)}
                    >
                      <TableCell numeric className="pl-4 text-muted-foreground">
                        {rowNumber(i)}
                      </TableCell>
                      <TableCell className="max-w-64 font-medium">
                        <CellText>{r.fullName}</CellText>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        <span className="block">{r.gradeLabel}</span>
                        <span className="block text-xs text-muted-foreground">
                          {r.sectionName ?? <NoValue />}
                        </span>
                      </TableCell>
                      <TableCell>
                        <ProfileStatusBadge done={r.done} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                        {r.lastUpdatedDisplay}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex justify-end">{profileAction(r)}</div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            }
            stacked={
              <StackedList aria-label="ARAL learners">
                {rows.map((r, i) => (
                  <StackedRow
                    key={r.id}
                    className="sm:px-4"
                    onSelect={() => setPreviewId(r.id)}
                    selected={preview?.id === r.id}
                    leading={
                      <span className="inline-block w-6 text-right text-xs tabular-nums text-muted-foreground">
                        {rowNumber(i)}
                      </span>
                    }
                    title={r.fullName}
                    state={<ProfileStatusBadge done={r.done} />}
                    meta={
                      <>
                        <span className={PILL_CLASS}>{r.gradeLabel}</span>
                        {r.sectionName ? <span className={PILL_CLASS}>{r.sectionName}</span> : null}
                        <span>Updated {r.lastUpdatedDisplay}</span>
                      </>
                    }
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
