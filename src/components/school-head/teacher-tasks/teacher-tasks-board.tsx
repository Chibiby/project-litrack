"use client";

import { useId, useMemo, useRef, useState } from "react";
import { CheckCheck, Filter, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { FacetSelect } from "@/components/ui/facet-select";
import { SearchInput } from "@/components/ui/search-input";
import { FilterMenu } from "@/components/ui/filter-menu";
import {
  LIST_TOOLBAR_FILTER,
  LIST_TOOLBAR_SEARCH,
  LIST_TOOLBAR_SEARCH_INPUT,
  ListColumnsMenu,
  ListDensityToggle,
  ListMoreMenu,
  ListSortButton,
} from "@/components/admin/management/list-toolbar";
import { Switch } from "@/components/ui/switch";
import { SelectItem } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ExpandableStackedItem, StackedList } from "@/components/ui/responsive-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { triggerDownload } from "@/components/reports/trigger-download";
import { TaskStatusCell } from "@/components/school-head/teacher-tasks/task-status-cell";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ARAL_TASK_KINDS } from "@/lib/monitoring/counts";
import { exportTeacherTasks } from "@/lib/actions/teacher-tasks";
import {
  TEACHER_TASK_KINDS,
  TEACHER_TASK_LABELS,
  isTeacherTaskKind,
  type TeacherTaskKind,
  type TeacherTaskSummary,
} from "@/lib/teacher-tasks/types";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import { TableFloor } from "@/components/ui/table-floor";

type KindFilter = TeacherTaskKind | "ALL";

type BoardSort = "name" | "most-pending";
const BOARD_SORTS = [
  { value: "name", label: "Name (A–Z)" },
  { value: "most-pending", label: "Most pending tasks" },
] as const;

/** A phone row's one line: what this teacher still owes, or that nothing is. */
function TaskSummaryLine({
  row,
  kinds,
}: {
  row: TeacherTaskSummary["rows"][number];
  kinds: readonly TeacherTaskKind[];
}) {
  const pending = kinds.filter((k) => row.pendingKinds.includes(k));
  return pending.length === 0 ? (
    <p className="mt-1 text-xs text-muted-foreground">Nothing pending</p>
  ) : (
    <p className="mt-1 text-xs text-warning-800 dark:text-warning-300">
      <span className="font-semibold">{pending.length} pending:</span>{" "}
      {pending.map((k) => TEACHER_TASK_LABELS[k]).join(", ")}
    </p>
  );
}

export function TeacherTasksBoard({
  summary,
  readOnly,
  schoolId,
  scope = "ALL",
}: {
  summary: TeacherTaskSummary;
  /** Super Admin school view: the export names the school explicitly. */
  readOnly: boolean;
  schoolId: string;
  /** ARAL: ARAL tutors and their ARAL tasks only. */
  scope?: "ALL" | "ARAL";
}) {
  const kinds: readonly TeacherTaskKind[] = scope === "ARAL" ? ARAL_TASK_KINDS : TEACHER_TASK_KINDS;
  const whoMany = scope === "ARAL" ? "ARAL tutors" : "teachers";
  const uid = useId();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<KindFilter>("ALL");
  const [pendingOnly, setPendingOnly] = useState(summary.teachersWithPending > 0);
  const [exporting, setExporting] = useState(false);
  const [sort, setSort] = useState<BoardSort>("name");
  const [compact, setCompact] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const columns = useMemo(
    () => [
      { key: "advisory", label: "Advisory" },
      ...kinds.map((k) => ({ key: k, label: TEACHER_TASK_LABELS[k] })),
    ],
    [kinds]
  );
  const shownKinds = kinds.filter((k) => !hidden.includes(k));
  const showAdvisory = !hidden.includes("advisory");
  const toggleColumn = (key: string) =>
    setHidden((h) => (h.includes(key) ? h.filter((x) => x !== key) : [...h, key]));
  const inFlight = useRef(false);

  const total = summary.rows.length;
  // A task filter always means "teachers behind on that task".
  const effectivePendingOnly = pendingOnly || kind !== "ALL";

  const scopeRows = useMemo(
    () =>
      summary.rows.filter((row) => {
        if (!effectivePendingOnly) return true;
        return kind === "ALL" ? row.pendingKinds.length > 0 : row.pendingKinds.includes(kind);
      }),
    [summary.rows, effectivePendingOnly, kind]
  );
  const needle = q.trim().toLowerCase();
  const visibleRows = useMemo(() => {
    const matched = needle ? scopeRows.filter((row) => row.name.toLowerCase().includes(needle)) : scopeRows;
    if (sort === "name") return matched;
    // Most pending first; ties keep the name order the rows arrive in.
    return [...matched].sort((a, b) => b.pendingKinds.length - a.pendingKinds.length);
  }, [scopeRows, needle, sort]);

  const filtersActive = needle !== "" || kind !== "ALL";

  function clearFilters() {
    setQ("");
    setKind("ALL");
  }

  function chooseKind(next: KindFilter) {
    setKind(next);
    setQ("");
  }

  async function runExport() {
    if (inFlight.current) return;
    inFlight.current = true;
    setExporting(true);
    try {
      const res = await callAction(() =>
        exportTeacherTasks({
          schoolId: readOnly ? schoolId : undefined,
          onlyPending: effectivePendingOnly,
          kind,
          scope,
        })
      );
      if (!res.ok) {
        toastFailure(res);
        return;
      }
      triggerDownload(res.data.base64, res.data.filename);
      toast.success(`Downloaded ${res.data.filename}`);
    } finally {
      inFlight.current = false;
      setExporting(false);
    }
  }

  const switchId = `${uid}-pending-only`;

  return (
    <TooltipProvider delayDuration={150}>
    <div className="flex flex-col">
      {/* Bleeds to the edges of the Compliance card that holds the tabs
          (owner 2026-12-02), so the list is not a card inside a card. The
          "Periods checked" and "Export covers" lines were removed (owner
          2026-12-02), so the toolbar sits right under the tabs. */}
      <div className="-m-3 sm:-m-4">
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
          {/* One joined toolbar: search, Filter (Task, Pending only), Sort, row
              spacing, Columns and More (Export). */}
          <ButtonGroup className="min-w-0 shrink">
          <SearchInput
            id={`${uid}-search`}
            className={LIST_TOOLBAR_SEARCH}
            inputClassName={LIST_TOOLBAR_SEARCH_INPUT}
            label="Search teachers by name"
            placeholder="Teacher name…"
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            resultCount={visibleRows.length}
          />
          <FilterMenu
            activeCount={(kind !== "ALL" ? 1 : 0) + (effectivePendingOnly && kind === "ALL" ? 1 : 0)}
            title="Filter"
            icon={Filter}
            tooltip="Filter the list"
            className={LIST_TOOLBAR_FILTER}
          >
          <div className="w-full">
            <FacetSelect
              id={`${uid}-kind`}
              label="Task"
              value={kind}
              onValueChange={(v) => chooseKind(v === "ALL" || isTeacherTaskKind(v) ? v : "ALL")}
            >
              <SelectItem value="ALL">All tasks</SelectItem>
              {kinds.map((k) => (
                <SelectItem key={k} value={k}>
                  {TEACHER_TASK_LABELS[k]}
                </SelectItem>
              ))}
            </FacetSelect>
          </div>
          <div className="flex min-h-11 items-center gap-2">
            <Switch
              id={switchId}
              checked={effectivePendingOnly}
              disabled={kind !== "ALL"}
              onCheckedChange={setPendingOnly}
            />
            <label htmlFor={switchId} className="text-sm">
              Pending only
            </label>
          </div>
          </FilterMenu>
          <ListSortButton value={sort} options={BOARD_SORTS} onValueChange={setSort} />
          <ListDensityToggle compact={compact} onToggle={() => setCompact((c) => !c)} />
          <ListColumnsMenu columns={columns} hidden={hidden} onToggle={toggleColumn} />
          <ListMoreMenu
            onExport={() => void runExport()}
            exporting={exporting}
            exportDisabled={total === 0}
          />
          </ButtonGroup>
          {filtersActive ? (
            <Button type="button" variant="ghost" className="h-11 lg:h-9" onClick={clearFilters}>
              <X aria-hidden /> Clear filters
            </Button>
          ) : null}
        </div>

        <TableFloor>
          {total === 0 ? (
            <EmptyState
              icon={Users}
              title={`No ${whoMany} to track yet`}
              description={
                scope === "ARAL"
                  ? "Teachers appear here once they are the ARAL tutor of at least one ARAL learner."
                  : "Approved, active teachers appear here once they join this school."
              }
              className="m-4"
            />
          ) : visibleRows.length === 0 ? (
            filtersActive ? (
              <EmptyState
                icon={Users}
                title="No teachers match"
                description={
                  needle
                    ? `No teacher in this view has a name containing "${q.trim()}".`
                    : `No teacher is behind on ${kind === "ALL" ? "any task" : TEACHER_TASK_LABELS[kind]}.`
                }
                className="m-4"
              />
            ) : (
              <EmptyState
                icon={CheckCheck}
                title={`All ${whoMany} are up to date`}
                description="Nobody has a pending task for the periods above."
                className="m-4"
              />
            )
          ) : (
            <>
              <div className="hidden xl:block">
                <Table density={compact ? "compact" : "default"}>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Teacher</TableHead>
                      {showAdvisory ? <TableHead>Advisory</TableHead> : null}
                      {shownKinds.map((k) => (
                        <TableHead key={k}>{TEACHER_TASK_LABELS[k]}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleRows.map((row) => (
                      <TableRow key={row.teacherId} className="align-top">
                        <TableCell className="font-medium">{row.name}</TableCell>
                        {showAdvisory ? (
                          <TableCell className="text-sm text-muted-foreground">
                            {row.advisorySections.length > 0
                              ? row.advisorySections.map((s) => s.label).join(", ")
                              : "No advisory"}
                          </TableCell>
                        ) : null}
                        {shownKinds.map((k) => (
                          <TableCell key={k} className="min-w-36 max-w-56">
                            <TaskStatusCell status={row.tasks[k]} />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="xl:hidden">
              <StackedList aria-label="Teachers and their tasks">
                {visibleRows.map((row) => (
                  <ExpandableStackedItem
                    key={row.teacherId}
                    label={row.name}
                    summary={
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{row.name}</p>
                      {showAdvisory ? (
                        <p className="text-sm text-muted-foreground">
                          {row.advisorySections.length > 0
                            ? row.advisorySections.map((s) => s.label).join(", ")
                            : "No advisory"}
                        </p>
                      ) : null}
                      <TaskSummaryLine row={row} kinds={shownKinds} />
                    </div>
                    }
                  >
                    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {shownKinds.map((k) => (
                        <div key={k} className="min-w-0">
                          <dt className="mb-1 text-xs font-medium text-foreground">
                            {TEACHER_TASK_LABELS[k]}
                          </dt>
                          <dd>
                            <TaskStatusCell status={row.tasks[k]} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </ExpandableStackedItem>
                ))}
              </StackedList>
              </div>
            </>
          )}
        </TableFloor>
      </div>
    </div>
    </TooltipProvider>
  );
}
