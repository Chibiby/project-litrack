"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { addDays, formatLocalDateKey, parseLocalDateKey, schoolToday } from "@/lib/date-keys";
import { saveAralWeeklyAttendance } from "@/lib/actions/attendance";
import { cn } from "@/lib/utils";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import { draftStorageKey, useGridDraft } from "@/lib/ui/use-grid-draft";
import { useAutosave } from "@/lib/ui/use-autosave";
import { AutosaveStatusLine } from "@/components/aral/autosave-status";
import { AttendanceGridRow } from "@/components/forms/aral-weekly-attendance-grid-row";
import {
  DETAILS_MAX,
  FRIDAY_LOCK_REASON,
  REASON_OPTIONS,
  REASON_OTHER,
  STATUS_LABEL,
  composeNote,
  isCellStatus,
  statusTakesReason,
  type CellStatus,
  type Day,
  type RowState,
  type WeeklyAttendanceGridExisting,
  type WeeklyAttendanceGridLearner,
} from "@/components/forms/aral-weekly-attendance-grid-shared";
import { TOOLBAR_ICON_ONLY } from "@/components/aral/date-nav";
import { TableFloor } from "@/components/ui/table-floor";

export type {
  WeeklyAttendanceGridExisting,
  WeeklyAttendanceGridLearner,
} from "@/components/forms/aral-weekly-attendance-grid-shared";

/**
 * Weekday and month names are hardcoded rather than taken from `Intl`: this grid
 * renders on the server and hydrates in the browser, and the two do not always
 * ship the same ICU locale data. A mismatch here would be a hydration error on
 * every column header.
 */
/**
 * Below 680px (measured on the grid) the table's parts become blocks and each
 * row a ten-column grid; the cells carry their own spans. The same cells are a
 * plain table above it, so there is one set of controls at every width.
 */
const STACKED_TABLE =
  "block [&>tbody]:block [&>thead]:block [&_tbody_td]:h-auto @[680px]/grid:table @[680px]/grid:[&>tbody]:table-row-group @[680px]/grid:[&>thead]:table-header-group @[680px]/grid:[&_tbody_td]:h-12";

const WEEKDAYS_SHORT = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const WEEKDAYS_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
/**
 * School days per week. The grid starts on Monday and runs Monday–Friday:
 * Saturday and Sunday are never school days, so their columns only ever
 * rendered as locked "No class" cells and cost the teacher horizontal room.
 * The week is still keyed and saved by its Monday, and a legacy weekend row
 * from an earlier build is left untouched rather than deleted — no cell for it
 * travels in a save.
 */
const WEEK_COLUMNS = 5;

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export type BulkAttendanceAction =
  | { kind: "status"; status: "PRESENT" | "ABSENT" | "EXCUSED" }
  | { kind: "clear" }
  | { kind: "remark"; note: string | null };

export type AralWeeklyAttendanceGridFormHandle = {
  save: () => void;
  /** Like `save`, but resolves true only once the server accepted the marks (or none were pending). */
  persist: () => Promise<boolean>;
  /** Puts every cell back to the last saved marks. */
  discard: () => void;
  applyBulk: (action: BulkAttendanceAction) => void;
};

type Props = {
  gradeId: string;
  /** Monday, `YYYY-MM-DD`. */
  weekStartKey: string;
  learners: WeeklyAttendanceGridLearner[];
  existing: WeeklyAttendanceGridExisting[];
  holidayKeys: string[];
  showSection: boolean;
  readOnly?: boolean;
  onSavePendingChange?: (pending: boolean) => void;
  /** Lets the toolbar's Bulk Actions button show a live count. */
  onSelectionChange?: (count: number) => void;
  /** True while any editable cell differs from the last saved marks. */
  onDirtyChange?: (dirty: boolean) => void;
};

type GridCell = {
  learnerId: string;
  date: string;
  status: Exclude<CellStatus, ""> | null;
  notes: string | null;
};

/** The cells whose status or reason differs from the baseline — exactly what a save sends. */
function changedCells(
  learners: WeeklyAttendanceGridLearner[],
  daysFor: (learner: WeeklyAttendanceGridLearner) => Day[],
  initial: Record<string, RowState>,
  rows: Record<string, RowState>
): GridCell[] {
  const cells: GridCell[] = [];
  for (const learner of learners) {
    for (const day of daysFor(learner)) {
      if (day.locked) continue;
      const beforeStatus = initial[learner.id]?.statuses[day.key] ?? "";
      const afterStatus = rows[learner.id]?.statuses[day.key] ?? "";
      const beforeNote = initial[learner.id]?.notes[day.key] ?? "";
      const afterNote = rows[learner.id]?.notes[day.key] ?? "";
      // A reason-only edit is a real edit: the cell travels when either half
      // changed, so re-typing a reason on an unchanged status still saves.
      if (beforeStatus === afterStatus && beforeNote === afterNote) continue;
      cells.push({
        learnerId: learner.id,
        date: day.key,
        status: afterStatus === "" ? null : afterStatus,
        notes: afterNote.length > 0 ? afterNote : null,
      });
    }
  }
  return cells;
}

type SaveResult = Awaited<ReturnType<typeof saveAralWeeklyAttendance>>;

/**
 * Sends the changed cells, one save per grade. A single-grade grid makes one
 * call, exactly as before. The all-grades grid holds several grades, and the
 * save action is keyed to one grade, so each grade's cells travel on their own.
 * On a failure the grades already saved stay saved: `savedLearnerIds` lets the
 * caller move only their baseline, so the rest are still unsaved and retried.
 */
async function saveCellsByGrade(
  cells: GridCell[],
  weekStart: string,
  gradeOf: (learnerId: string) => string
): Promise<
  | { ok: true }
  | { ok: false; failure: Extract<SaveResult, { ok: false }>; savedLearnerIds: Set<string> }
> {
  const byGrade = new Map<string, GridCell[]>();
  for (const cell of cells) {
    const grade = gradeOf(cell.learnerId);
    const list = byGrade.get(grade);
    if (list) list.push(cell);
    else byGrade.set(grade, [cell]);
  }
  const savedLearnerIds = new Set<string>();
  for (const [gradeId, gradeCells] of byGrade) {
    const res = await callAction(() =>
      saveAralWeeklyAttendance({ gradeId, weekStart, cells: gradeCells })
    );
    if (!res.ok) return { ok: false, failure: res, savedLearnerIds };
    for (const cell of gradeCells) savedLearnerIds.add(cell.learnerId);
  }
  return { ok: true };
}

/** The baseline after a partial save: saved learners take what was sent. */
function withSavedRows(
  baseline: Record<string, RowState>,
  sent: Record<string, RowState>,
  savedLearnerIds: Set<string>
): Record<string, RowState> {
  if (savedLearnerIds.size === 0) return baseline;
  const next = { ...baseline };
  for (const id of savedLearnerIds) {
    if (sent[id]) next[id] = sent[id];
  }
  return next;
}

/**
 * The week's columns. A day after `todayKey` (today in the school's timezone)
 * is locked as "Not yet": attendance records what happened, and the server
 * refuses a mark for a future day.
 */
export function buildDays(
  weekStartKey: string,
  holidayKeys: string[],
  todayKey: string = formatLocalDateKey(schoolToday())
): Day[] {
  const holidays = new Set(holidayKeys);
  const start = parseLocalDateKey(weekStartKey);
  return Array.from({ length: WEEK_COLUMNS }, (_, i) => {
    const date = addDays(start, i);
    const key = formatLocalDateKey(date);
    const dow = date.getDay();
    const weekend = dow === 0 || dow === 6;
    // Locked in the grid only: rates, reports and exports still count Friday.
    const friday = dow === 5;
    const holiday = holidays.has(key);
    const future = key > todayKey;
    const monthDay = `${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}`;
    return {
      key,
      weekday: WEEKDAYS_SHORT[dow],
      monthDay,
      aria: `${WEEKDAYS_LONG[dow]}, ${monthDay}`,
      locked: weekend || friday || holiday || future,
      lockReason: holiday
        ? "Holiday"
        : weekend
          ? "No class"
          : friday
            ? FRIDAY_LOCK_REASON
            : future
              ? "Not yet"
              : "",
      showsStoredMark: friday && !holiday,
    };
  });
}

function toInitial(
  learners: WeeklyAttendanceGridLearner[],
  existing: WeeklyAttendanceGridExisting[],
  days: Day[]
): Record<string, RowState> {
  const byLearner = new Map<string, WeeklyAttendanceGridExisting[]>();
  for (const row of existing) {
    const list = byLearner.get(row.learnerId);
    if (list) list.push(row);
    else byLearner.set(row.learnerId, [row]);
  }

  const init: Record<string, RowState> = {};
  for (const learner of learners) {
    const statuses: Record<string, CellStatus> = {};
    const notes: Record<string, string> = {};
    for (const day of days) {
      statuses[day.key] = "";
      notes[day.key] = "";
    }
    for (const row of byLearner.get(learner.id) ?? []) {
      if (row.dateKey in statuses && isCellStatus(row.status)) {
        statuses[row.dateKey] = row.status;
        // The reason is per-day now, and belongs to the day it is stored on.
        if (row.notes) notes[row.dateKey] = row.notes;
      }
    }
    init[learner.id] = { statuses, notes };
  }
  return init;
}

function countRow(row: RowState | undefined, days: Day[]) {
  let present = 0;
  let absent = 0;
  let excused = 0;
  let late = 0;
  for (const day of days) {
    switch (row?.statuses[day.key]) {
      case "PRESENT":
        present += 1;
        break;
      case "ABSENT":
        absent += 1;
        break;
      case "EXCUSED":
        excused += 1;
        break;
      case "LATE":
        late += 1;
        break;
      default:
        break;
    }
  }
  const marked = present + late + absent + excused;
  // A late learner attended, so LATE counts toward the rate — but it keeps its
  // own status and is never folded into the Present column.
  const percent = marked > 0 ? Math.round(((present + late) / marked) * 100) : 0;
  return { present, absent, excused, late, marked, percent };
}

function TotalsAnnouncer({ message }: { message: string }) {
  const [announced, setAnnounced] = useState("");
  const previous = useRef(message);

  useEffect(() => {
    if (message === previous.current) return;
    previous.current = message;
    const timer = window.setTimeout(() => setAnnounced(message), 1000);
    return () => window.clearTimeout(timer);
  }, [message]);

  return (
    <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {announced}
    </span>
  );
}

export const AralWeeklyAttendanceGridForm = forwardRef<
  AralWeeklyAttendanceGridFormHandle,
  Props
>(function AralWeeklyAttendanceGridForm(
  {
    gradeId,
    weekStartKey,
    learners,
    existing,
    holidayKeys,
    showSection,
    readOnly,
    onSavePendingChange,
    onSelectionChange,
    onDirtyChange,
  },
  ref
) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Memoized so it keeps its identity across re-renders triggered by this
  // component's own state (rows, selected, pending) — `AttendanceGridRow` is
  // memoized against it, and a fresh array every render would defeat that.
  const days = useMemo(
    () => buildDays(weekStartKey, holidayKeys),
    [weekStartKey, holidayKeys]
  );
  /**
   * The columns as one learner's row sees them. Only the all-grades view gives a
   * learner holidays of its own: a day one grade keeps as a holiday locks that
   * grade's rows while the other grades stay open. Cached per grade, so each row
   * gets a stable array and `AttendanceGridRow`'s memoization still holds.
   */
  const daysByGrade = useMemo(() => {
    const byGrade = new Map<string, Day[]>();
    for (const learner of learners) {
      if (!learner.gradeId || !learner.holidayKeys?.length) continue;
      if (byGrade.has(learner.gradeId)) continue;
      byGrade.set(
        learner.gradeId,
        buildDays(weekStartKey, [...holidayKeys, ...learner.holidayKeys])
      );
    }
    return byGrade;
  }, [learners, weekStartKey, holidayKeys]);
  const daysFor = useCallback(
    (learner: WeeklyAttendanceGridLearner): Day[] =>
      (learner.gradeId && daysByGrade.get(learner.gradeId)) || days,
    [daysByGrade, days]
  );
  const learnerById = useMemo(
    () => new Map(learners.map((l) => [l.id, l])),
    [learners]
  );
  const gradeOf = useCallback(
    (learnerId: string) => learnerById.get(learnerId)?.gradeId ?? gradeId,
    [learnerById, gradeId]
  );
  /**
   * What the week looked like when it loaded. Saves send the difference, so an
   * untouched cell is never rewritten — that is what preserves a legacy LATE row
   * and what makes "No changes to save" honest.
   */
  const [initial, setInitial] = useState(() =>
    toInitial(learners, existing, days)
  );
  const [rows, setRows] = useState(initial);
  const [selected, setSelected] = useState<Record<string, boolean>>({});

  /**
   * Enrolling a learner ends in `router.refresh()` (see `enroll-to-aral-dialog`),
   * which lengthens `learners` without remounting this form — the panel keys the
   * grid on the loaded week, not on the roster, so that marks already typed into
   * other rows survive. Both halves above were seeded on first mount, so without
   * this a learner who arrives that way has no entry: the `if (!row)` bails below
   * would reject every edit to its cells and skip it on save, with nothing on
   * screen to say so. Seeding baseline and rows from the same object is what
   * keeps an untouched new row diffing as clean, so it stays "nothing to save".
   */
  const unseeded = learners.filter((learner) => !(learner.id in rows));
  if (unseeded.length > 0) {
    const seeded = toInitial(unseeded, existing, days);
    setInitial((prev) => ({ ...seeded, ...prev }));
    setRows((prev) => ({ ...seeded, ...prev }));
  }

  useEffect(() => {
    onSavePendingChange?.(pending);
  }, [pending, onSavePendingChange]);

  const selectedCount = useMemo(
    () => learners.reduce((n, l) => (selected[l.id] ? n + 1 : n), 0),
    [learners, selected]
  );

  useEffect(() => {
    onSelectionChange?.(selectedCount);
  }, [selectedCount, onSelectionChange]);

  // Stable identity (closes only over the `setRows` setter) so every row's
  // `onCellChange` prop is referentially unchanged across renders — a
  // necessary condition for `AttendanceGridRow`'s memoization to skip
  // unrelated rows on every cell edit.
  const setCell = useCallback(
    (learnerId: string, dateKey: string, status: CellStatus, note: string) => {
      setRows((prev) => {
        const row = prev[learnerId];
        if (!row) return prev;
        return {
          ...prev,
          [learnerId]: {
            statuses: { ...row.statuses, [dateKey]: status },
            // Present and No Class carry no reason, so switching to either drops
            // whatever the previous status had recorded rather than leaving an
            // orphaned explanation attached to the day.
            notes: {
              ...row.notes,
              [dateKey]: statusTakesReason(status) ? note : "",
            },
          },
        };
      });
    },
    []
  );

  const toggleSelect = useCallback((learnerId: string, value: boolean) => {
    setSelected((prev) => ({ ...prev, [learnerId]: value }));
  }, []);

  const clearRow = useCallback(
    (learnerId: string) => {
      if (readOnly || pending) return;
      const learner = learnerById.get(learnerId);
      const editable = (learner ? daysFor(learner) : days).filter((d) => !d.locked);
      setRows((prev) => {
        const row = prev[learnerId];
        if (!row) return prev;
        const statuses = { ...row.statuses };
        const notes = { ...row.notes };
        for (const day of editable) {
          statuses[day.key] = "";
          notes[day.key] = "";
        }
        return { ...prev, [learnerId]: { statuses, notes } };
      });
      toast.success("Row cleared. Save to keep the change.");
    },
    [readOnly, pending, days, daysFor, learnerById]
  );

  const applyBulk = useCallback(
    (action: BulkAttendanceAction) => {
      if (readOnly || pending) return;
      const targets = learners.filter((l) => selected[l.id]);
      if (targets.length === 0) {
        toast("Select at least one learner first");
        return;
      }

      setRows((prev) => {
        const next = { ...prev };
        for (const learner of targets) {
          const row = next[learner.id];
          if (!row) continue;
          const editable = daysFor(learner).filter((d) => !d.locked);
          const statuses = { ...row.statuses };
          const notes = { ...row.notes };
          for (const day of editable) {
            if (action.kind === "status") {
              statuses[day.key] = action.status;
              if (!statusTakesReason(action.status)) notes[day.key] = "";
            } else if (action.kind === "clear") {
              statuses[day.key] = "";
              notes[day.key] = "";
            } else if (statusTakesReason(statuses[day.key])) {
              // A remark explains an absence, so it only lands on days that
              // actually carry one. Present and unmarked days are left alone
              // rather than given a reason that contradicts them.
              notes[day.key] = action.note ?? "";
            }
          }
          next[learner.id] = { statuses, notes };
        }
        return next;
      });

      const n = targets.length;
      const who = `${n} learner${n === 1 ? "" : "s"}`;
      const label =
        action.kind === "status"
          ? `Marked ${who} ${STATUS_LABEL[action.status]}`
          : action.kind === "clear"
            ? `Cleared ${who}`
            : `Remark applied to ${who}`;
      toast.success(`${label}. Save to keep the change.`);
    },
    [readOnly, pending, learners, selected, daysFor]
  );

  const dirty = useMemo(
    () => changedCells(learners, daysFor, initial, rows).length > 0,
    [learners, daysFor, initial, rows]
  );

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // Unsaved marks survive a reload, an app update, a dropped connection or a
  // frozen tab: they are kept on this device until a save is confirmed.
  useGridDraft({
    storageKey: draftStorageKey("attendance", gradeId, weekStartKey),
    enabled: !readOnly,
    baseline: initial,
    rows,
    setRows,
    onRestored: (n) =>
      toast(
        `Restored unsaved attendance for ${n} learner${n === 1 ? "" : "s"} from earlier. It will save automatically.`
      ),
  });

  /**
   * The autosave's save: no toasts, no refresh, and the cells stay enabled so a
   * teacher still typing keeps focus. The baseline moves to exactly what was
   * sent, so a mark typed while this was in flight stays unsaved and goes next.
   */
  const quietSave = useCallback(async (): Promise<boolean> => {
    if (readOnly) return false;
    const snapshot = rows;
    const cells = changedCells(learners, daysFor, initial, snapshot);
    if (cells.length === 0) return true;
    const res = await saveCellsByGrade(cells, weekStartKey, gradeOf);
    if (!res.ok) {
      setInitial((prev) => withSavedRows(prev, snapshot, res.savedLearnerIds));
      return false;
    }
    setInitial(snapshot);
    return true;
  }, [readOnly, rows, learners, daysFor, initial, gradeOf, weekStartKey]);

  const autosave = useAutosave({
    enabled: !readOnly,
    dirty,
    changeToken: rows,
    busy: pending,
    save: quietSave,
  });

  const persist = useCallback((): Promise<boolean> => {
    if (readOnly || pending) {
      // Refusing without trying must still say so, or "Save and continue" just
      // closes and looks like it did nothing.
      if (pending) toast("Still saving. Try again in a moment.");
      else toast.error("This week is locked, so these marks can't be saved.");
      return Promise.resolve(false);
    }

    const cells = changedCells(learners, daysFor, initial, rows);

    if (cells.length === 0) {
      toast("Everything here is already saved.");
      return Promise.resolve(true);
    }

    return new Promise<boolean>((resolve) => {
      startTransition(async () => {
        let ok = false;
        try {
          const toastId = toast.loading("Saving weekly attendance…");
          const sent = rows;
          const res = await saveCellsByGrade(cells, weekStartKey, gradeOf);
          if (!res.ok) {
            setInitial((prev) => withSavedRows(prev, sent, res.savedLearnerIds));
            toastFailure(res.failure, { id: toastId });
            return;
          }

          toast.success("Weekly attendance saved", { id: toastId });
          // Every cell that travelled was accepted, so the baseline becomes what is
          // on screen and the grid is clean again.
          setInitial(rows);
          router.refresh();
          ok = true;
        } finally {
          resolve(ok);
        }
      });
    });
  }, [
    readOnly,
    pending,
    daysFor,
    learners,
    initial,
    rows,
    gradeOf,
    weekStartKey,
    router,
  ]);

  const handleSave = useCallback(() => {
    if (readOnly || pending) return;
    void persist();
  }, [persist, readOnly, pending]);

  const discard = useCallback(() => {
    setRows(initial);
  }, [initial]);

  useImperativeHandle(
    ref,
    () => ({ save: handleSave, persist, discard, applyBulk }),
    [handleSave, persist, discard, applyBulk]
  );

  if (learners.length === 0) {
    return (
      <p className="p-4 text-sm text-muted-foreground">
        No ARAL learners match this filter.
      </p>
    );
  }

  const allSelected = learners.every((l) => selected[l.id]);
  const someSelected = !allSelected && learners.some((l) => selected[l.id]);

  const totals = learners.reduce(
    (acc, learner) => {
      const row = countRow(rows[learner.id], daysFor(learner));
      acc.present += row.present;
      acc.absent += row.absent;
      acc.excused += row.excused;
      if (row.marked > 0) {
        acc.percentSum += row.percent;
        acc.marked += 1;
      }
      return acc;
    },
    { present: 0, absent: 0, excused: 0, percentSum: 0, marked: 0 }
  );
  const averagePercent =
    totals.marked > 0 ? Math.round(totals.percentSum / totals.marked) : 0;

  return (
    <>
      {!readOnly ? <AutosaveStatusLine status={autosave.status} className="px-4 py-2" /> : null}
      <TableFloor>
        <div className="overflow-x-auto @container/grid">
          {/* Narrower than 680px each learner is two lines: the name, then the
              five days side by side. No sideways scroll at any width. */}
          <Table className={STACKED_TABLE}>
            <TableHeader>
              <TableRow className="flex items-center px-4 @[680px]/grid:table-row">
                <TableHead className="flex h-11 items-center gap-2 p-0 @[680px]/grid:table-cell @[680px]/grid:h-10 @[680px]/grid:w-10 @[680px]/grid:px-2">
                  <Checkbox
                    checked={
                      allSelected ? true : someSelected ? "indeterminate" : false
                    }
                    disabled={readOnly || pending}
                    onCheckedChange={(value) =>
                      setSelected(
                        value === true
                          ? Object.fromEntries(learners.map((l) => [l.id, true]))
                          : {}
                      )
                    }
                    aria-label={
                      allSelected ? "Clear selection" : "Select all learners"
                    }
                  />
                  <span aria-hidden className="@[680px]/grid:hidden">Select all</span>
                </TableHead>
                <TableHead className="hidden w-10 px-2 @[680px]/grid:table-cell">#</TableHead>
                <TableHead className="hidden px-2 @[680px]/grid:table-cell">
                  Learner
                </TableHead>
                {showSection && <TableHead className="hidden px-2 @[900px]/grid:table-cell">Section</TableHead>}
                {days.map((day) => (
                  <TableHead key={day.key} className="hidden px-1 text-center @[680px]/grid:table-cell @[680px]/grid:w-[68px] @[900px]/grid:w-auto">
                    <span className="block">{day.weekday}</span>
                    <span className="block font-normal normal-case tracking-normal text-muted-foreground">
                      {day.monthDay}
                    </span>
                  </TableHead>
                ))}
                <TableHead className="hidden w-12 px-2 text-center @[680px]/grid:table-cell">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {learners.map((learner, index) => (
                <AttendanceGridRow
                  key={learner.id}
                  learner={learner}
                  index={index}
                  showSection={showSection}
                  days={daysFor(learner)}
                  rowState={rows[learner.id]}
                  selected={!!selected[learner.id]}
                  disabled={!!readOnly || pending}
                  onToggleSelect={toggleSelect}
                  onCellChange={setCell}
                  onClearRow={clearRow}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      </TableFloor>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 p-4 text-sm text-muted-foreground">
        <span className="rounded-full bg-muted px-2.5 py-1 font-medium text-foreground">
          Summary ({learners.length} learner{learners.length === 1 ? "" : "s"})
        </span>
        <TotalsAnnouncer
          key={weekStartKey}
          message={`Present ${totals.present}, absent ${totals.absent}, excused ${totals.excused}. Average attendance ${averagePercent} percent.`}
        />
        <span>
          Total Present:{" "}
          <span className="font-semibold tabular-nums text-success-700 dark:text-success-400">
            {totals.present}
          </span>
        </span>
        <span>
          Total Absent:{" "}
          <span className="font-semibold tabular-nums text-red-600 dark:text-red-400">
            {totals.absent}
          </span>
        </span>
        <span>
          Total Excused:{" "}
          <span className="font-semibold tabular-nums text-warning-700 dark:text-warning-400">
            {totals.excused}
          </span>
        </span>
        <span>
          Average Attendance:{" "}
          <span className="font-semibold tabular-nums text-aral-700 dark:text-aral-300">
            {averagePercent} %
          </span>
        </span>
      </div>
    </>
  );
});

/**
 * The toolbar's Bulk Actions menu. It sits beside Save rather than inside the
 * grid, so the panel owns the button while the grid owns the selection; the two
 * meet at the form's imperative handle.
 */
export function BulkAttendanceActions({
  selectedCount,
  disabled,
  onApply,
}: {
  selectedCount: number;
  disabled?: boolean;
  onApply: (action: BulkAttendanceAction) => void;
}) {
  const [open, setOpen] = useState(false);
  const [remarkOpen, setRemarkOpen] = useState(false);
  const [reason, setReason] = useState<string>(REASON_OPTIONS[0]);
  const [details, setDetails] = useState("");

  function run(action: BulkAttendanceAction) {
    onApply(action);
    setOpen(false);
    setRemarkOpen(false);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setRemarkOpen(false);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          title="Bulk Actions"
          className={cn("relative", TOOLBAR_ICON_ONLY)}
        >
          <ListChecks className="size-5 @[1180px]/nav:hidden" aria-hidden />
          {selectedCount > 0 ? (
            <span
              aria-hidden
              className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold tabular-nums text-primary-foreground @[1180px]/nav:hidden"
            >
              {selectedCount}
            </span>
          ) : null}
          Bulk Actions
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-0">
        <div className="border-b border-border/60 px-3 py-2 text-sm font-semibold">
          Bulk Actions
        </div>
        <div className="p-1">
          <BulkItem
            label="Mark as Present (P)"
            onClick={() => run({ kind: "status", status: "PRESENT" })}
          />
          <BulkItem
            label="Mark as Absent (A)"
            onClick={() => run({ kind: "status", status: "ABSENT" })}
          />
          <BulkItem
            label="Mark as Excused (E)"
            onClick={() => run({ kind: "status", status: "EXCUSED" })}
          />
          <BulkItem
            label="Clear Attendance"
            onClick={() => run({ kind: "clear" })}
          />
          <BulkItem
            label="Add Remarks"
            onClick={() => setRemarkOpen((v) => !v)}
          />
        </div>

        {remarkOpen && (
          <div className="space-y-2 border-t border-border/60 p-3">
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="h-11 text-sm lg:h-8">
                <SelectValue placeholder="Select reason" />
              </SelectTrigger>
              <SelectContent>
                {REASON_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
                <SelectItem value={REASON_OTHER}>{REASON_OTHER}</SelectItem>
              </SelectContent>
            </Select>
            <Textarea
              value={details}
              maxLength={DETAILS_MAX}
              placeholder="Optional details…"
              className="min-h-[60px] text-sm"
              aria-label="Bulk remark details"
              onChange={(e) => setDetails(e.target.value)}
            />
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={() =>
                run({ kind: "remark", note: composeNote(reason, details) })
              }
            >
              Apply remark
            </Button>
            <p className="text-xs text-muted-foreground">
              Applies only to days already marked Absent or Excused.
            </p>
          </div>
        )}

        <div className="border-t border-border/60 px-3 py-2 text-xs text-muted-foreground">
          Selected:{" "}
          <span className="font-medium tabular-nums text-foreground">
            {selectedCount}
          </span>{" "}
          learner{selectedCount === 1 ? "" : "s"}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function BulkItem({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      className="flex w-full items-center rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
    >
      {label}
    </Button>
  );
}

