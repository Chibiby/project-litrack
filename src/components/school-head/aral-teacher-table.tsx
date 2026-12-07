"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { SEARCH_BAR_WIDTH, SearchInput } from "@/components/ui/search-input";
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
import { LearnerPagination } from "@/components/learners/learner-pagination";
import { EmploymentTypeChip } from "@/components/teachers/employment-type-chip";
import { EMPLOYMENT_TYPE_LABELS } from "@/lib/constants/enum-labels";
import { setLearnerAralTeacher } from "@/lib/actions/learner";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import {
  ListNavigationProvider,
  useListNavigate,
} from "@/components/nav/list-navigation";
import { ListBusyRegion, TableSectionSkeleton } from "@/components/loading";
import { TableFloor } from "@/components/ui/table-floor";

export type AralTeacherOption = {
  id: string;
  fullName: string;
  /** Advisory section label, or null for an ARAL-only teacher. */
  advisoryLabel: string | null;
  /**
   * Whether they hold a DepEd plantilla item, or null if never recorded.
   *
   * Shown, never applied: any active teacher may be designated regardless, which
   * is the point of tracking it separately from the advisory.
   */
  employmentType: "DEPED_PLANTILLA" | "NON_DEPED" | null;
};

/** "Marivic Santos (Grade 3 · Sampaguita)". The chip beside it carries employment. */
function describeTeacher(t: AralTeacherOption): string {
  return t.advisoryLabel
    ? `${t.fullName} (${t.advisoryLabel})`
    : `${t.fullName} (ARAL-only)`;
}

/**
 * The same name with the employment type folded in, for a native `<option>` —
 * which holds text and nothing else, so there the chip has to become a word.
 */
function describeTeacherOption(t: AralTeacherOption): string {
  const detail = [
    t.employmentType ? EMPLOYMENT_TYPE_LABELS[t.employmentType] : null,
    t.advisoryLabel ?? "ARAL-only",
  ]
    .filter(Boolean)
    .join(" · ");
  return `${t.fullName} (${detail})`;
}

export type AralLearnerRow = {
  id: string;
  fullName: string;
  gradeLabel: string;
  sectionName: string | null;
  /** Advisory teacher (roster owner) — distinct from the ARAL tutor. */
  adviserName: string | null;
  aralTeacherId: string | null;
};

export type AralListPagination = {
  page: number;
  totalPages: number;
  totalCount: number;
  q: string;
  basePath: string;
  searchParams: Record<string, string | undefined>;
};

/**
 * ARAL tutor designation — the second, independent axis.
 *
 * Advisory (grade + section) and ARAL are separate assignments: any active
 * teacher may be designated here, whether or not they advise a section, and a
 * learner's ARAL tutor need not be their adviser. This is also the only place
 * a School Head can hand ARAL learners over before removing a teacher, so the
 * teacher dropdown is deliberately the whole active roster, not just advisers.
 */
export function AralTeacherTable(props: {
  rows: AralLearnerRow[];
  teachers: AralTeacherOption[];
  list: AralListPagination;
  readOnly?: boolean;
}) {
  return (
    <ListNavigationProvider>
      <AralTeacherTablePanel {...props} />
    </ListNavigationProvider>
  );
}

/**
 * Rendered strictly INSIDE `ListNavigationProvider` (see `AralTeacherTable`
 * above) — `useListNavigate` here and `useListPending` inside `ListBusyRegion`
 * further down are both read from a component that must be a DESCENDANT of
 * the provider, never a sibling rendered from the same return.
 */
function AralTeacherTablePanel({
  rows,
  teachers,
  list,
  readOnly = false,
}: {
  rows: AralLearnerRow[];
  teachers: AralTeacherOption[];
  list: AralListPagination;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const navigate = useListNavigate();
  const [, startTransition] = useTransition();
  const [searchValue, setSearchValue] = useState(list.q);
  /** Row-local overrides so a select reflects the change before the refresh lands. */
  const [overrides, setOverrides] = useState<Record<string, string | null>>({});
  /**
   * The learner whose designation is saving. This locks that one select while
   * its write is in flight; a table-wide flag froze every other row too, so one
   * slow save stopped a School Head from designating anybody else.
   */
  const [savingId, setSavingId] = useState<string | null>(null);

  // Adjusted during render (React docs "adjusting state when a prop changes"
  // pattern) rather than an effect.
  const [prevListQ, setPrevListQ] = useState(list.q);
  // The last term this box sent to the URL. When that same term comes back it
  // is our own search landing, and adopting it would erase characters typed
  // while the request was in flight.
  const [pushedQ, setPushedQ] = useState(list.q);
  if (list.q !== prevListQ) {
    setPrevListQ(list.q);
    if (list.q !== pushedQ) {
      setSearchValue(list.q);
      setPushedQ(list.q);
    }
  }

  // Server data is the source of truth once it arrives; drop stale overrides.
  const [prevRows, setPrevRows] = useState(rows);
  if (rows !== prevRows) {
    setPrevRows(rows);
    setOverrides({});
  }

  const teacherById = useMemo(
    () => new Map(teachers.map((t) => [t.id, t])),
    [teachers]
  );

  const pushListQuery = (next: { page?: number; q?: string }) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(list.searchParams)) {
      if (v !== undefined && v !== "" && k !== "page" && k !== "q") params.set(k, v);
    }
    const q = next.q !== undefined ? next.q : list.q;
    const page = next.page !== undefined ? next.page : list.page;
    if (q) params.set("q", q);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    navigate(qs ? `${list.basePath}?${qs}` : list.basePath);
  };

  const searchNow = (value: string) => {
    const term = value.trim();
    if (term === pushedQ) return;
    setPushedQ(term);
    pushListQuery({ page: 1, q: term });
  };

  const onChangeTeacher = (row: AralLearnerRow, nextId: string | null) => {
    const previous = overrides[row.id] ?? row.aralTeacherId;
    if (previous === nextId) return;

    setOverrides((prev) => ({ ...prev, [row.id]: nextId }));
    setSavingId(row.id);

    const fd = new FormData();
    fd.set("learnerId", row.id);
    // Empty string clears the designation — the action maps "" to null.
    fd.set("aralTeacherId", nextId ?? "");

    startTransition(async () => {
      // `finally` rather than a plain call after the await: a thrown action
      // would otherwise leave this row locked and reading "Saving…" forever.
      try {
        const res = await callAction(() => setLearnerAralTeacher(fd));
        if (!res.ok) {
          // Roll the select back so it never shows an assignment that did not stick.
          setOverrides((prev) => ({ ...prev, [row.id]: previous }));
          toastFailure(res);
          return;
        }
        toast.success(
          nextId
            ? `${row.fullName} assigned to ${teacherById.get(nextId)?.fullName ?? "teacher"}`
            : `ARAL tutor cleared for ${row.fullName}`
        );
        router.refresh();
      } finally {
        setSavingId(null);
      }
    });
  };

  return (
    <Card>
      <CardContent className="p-0">
        <div className="border-b px-4 py-3 text-sm font-medium">
          ARAL learners ({list.totalCount})
        </div>

        <div className="flex flex-wrap items-end gap-2 border-b px-4 py-3">
          <SearchInput
            id="aral-search"
            label="Search ARAL learners"
            labelVisible
            value={searchValue}
            onValueChange={setSearchValue}
            onDebouncedChange={searchNow}
            placeholder="Learner name…"
            className={SEARCH_BAR_WIDTH}
          />
          {list.q ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearchValue("");
                setPushedQ("");
                pushListQuery({ page: 1, q: "" });
              }}
            >
              Clear
            </Button>
          ) : null}
        </div>

        <TableFloor>
          <ListBusyRegion
            label="ARAL learners"
            skeleton={
              <TableSectionSkeleton
                rows={Math.min(rows.length || 8, 8)}
                columns={5}
                showToolbar={false}
              />
            }
          >
          {(() => {
            const rowsWithValue = rows.map((row) => {
              const value = row.id in overrides ? overrides[row.id] : row.aralTeacherId;
              return { row, value, assigned: value ? teacherById.get(value) ?? null : null };
            });
            if (rows.length === 0) {
              return (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                  {list.q
                    ? "No ARAL learners match your search."
                    : "No ARAL learners yet. Teachers enrol learners into ARAL from their grade view."}
                </p>
              );
            }
            const assignment = (
              row: (typeof rows)[number],
              value: string | null | undefined,
              assigned: ReturnType<typeof teacherById.get> | null,
              selectId: string
            ) =>
              readOnly ? (
                value ? (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className="border-aral-200 text-aral-800 dark:text-aral-200"
                    >
                      {assigned ? describeTeacher(assigned) : "Assigned"}
                    </Badge>
                    <EmploymentTypeChip employmentType={assigned?.employmentType ?? null} />
                  </span>
                ) : (
                  <Badge variant="outline">Not designated</Badge>
                )
              ) : (
                <>
                  <Label htmlFor={selectId} className="sr-only">
                    ARAL tutor for {row.fullName}
                  </Label>
                  <select
                    id={selectId}
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm max-lg:h-11"
                    value={value ?? ""}
                    disabled={savingId === row.id || teachers.length === 0}
                    onChange={(e) =>
                      onChangeTeacher(row, e.target.value === "" ? null : e.target.value)
                    }
                  >
                    <option value="">Not designated</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {describeTeacherOption(t)}
                      </option>
                    ))}
                  </select>
                  {savingId === row.id ? (
                    <p className="mt-1 text-xs text-muted-foreground">Saving…</p>
                  ) : null}
                </>
              );
            return (
              <ResponsiveTable
                table={
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Learner</TableHead>
                        <TableHead>Grade</TableHead>
                        <TableHead>Section</TableHead>
                        <TableHead>Adviser</TableHead>
                        <TableHead className="min-w-64">ARAL tutor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rowsWithValue.map(({ row, value, assigned }) => (
                        <TableRow key={row.id}>
                          <TableCell className="max-w-64 font-medium">
                            <CellText>{row.fullName}</CellText>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{row.gradeLabel}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {row.sectionName ?? <NoValue />}
                          </TableCell>
                          <TableCell className="max-w-56 text-sm text-muted-foreground">
                            {row.adviserName ? <CellText>{row.adviserName}</CellText> : <NoValue />}
                          </TableCell>
                          <TableCell>
                            {assignment(row, value, assigned, `aral-teacher-${row.id}`)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                }
                stacked={
                  <StackedList aria-label="ARAL learners">
                    {rowsWithValue.map(({ row, value, assigned }) => (
                      <StackedRow
                        key={row.id}
                        className="sm:px-4"
                        title={row.fullName}
                        meta={
                          <span className="truncate">
                            {row.gradeLabel}
                            {row.sectionName ? ` · ${row.sectionName}` : ""}
                          </span>
                        }
                        details={[{ label: "Adviser", value: row.adviserName ?? <NoValue /> }]}
                      >
                        {assignment(row, value, assigned, `aral-teacher-m-${row.id}`)}
                      </StackedRow>
                    ))}
                  </StackedList>
                }
              />
            );
          })()}
          </ListBusyRegion>
        </TableFloor>

        <LearnerPagination
          basePath={list.basePath}
          page={list.page}
          totalPages={list.totalPages}
          searchParams={{ ...list.searchParams, q: list.q || undefined }}
        />
      </CardContent>
    </Card>
  );
}
