"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Lock, Save } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/legacy/components/ui/select";
import { AralDateNav } from "@/legacy/components/aral/date-nav";
import {
  AralAdvisoryFilter,
  type AralAdvisoryGroup,
} from "@/legacy/components/aral/aral-scope-select";
import { AttendanceWeekStats } from "@/legacy/components/aral/attendance-week-stats";
import { computeWeekStats } from "@/lib/attendance/week-stats";
import {
  ARAL_ATTENDANCE_SORTS,
  sortAttendanceLearners,
  type AralAttendanceSort,
} from "@/lib/aral/grid-sorts";
import {
  AralWeeklyAttendanceGridForm,
  BulkAttendanceActions,
  type AralWeeklyAttendanceGridFormHandle,
  type WeeklyAttendanceGridExisting,
  type WeeklyAttendanceGridLearner,
} from "@/legacy/components/forms/aral-weekly-attendance-grid-form";
import {
  fetchAralAttendanceAllGradesForWeek,
  fetchAralAttendanceForWeek,
} from "@/lib/actions/aral-grid";
import {
  ALL_GRADES_ATTENDANCE_PATH,
  commonHolidayKeys,
} from "@/lib/aral/all-grades";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import { runGuarded } from "@/lib/ui/unsaved-guard";
import {
  UnsavedChangesBadge,
  UnsavedGridGuard,
} from "@/components/aral/unsaved-grid-guard";
import {
  formatLocalDateKey,
  parseLocalDateKey,
  schoolToday,
} from "@/lib/date-keys";
import {
  ATTENDANCE_EDIT_GRACE_DAYS,
  attendanceDeadline,
  formatLongDate,
  formatWeekOption,
  WEEK_PICKER_HISTORY,
  weekPickerKeys,
} from "@/lib/week-range";
import { getMonday, cn } from "@/lib/utils";
import type { LearnerListSectionFilter } from "@/lib/learners/pagination";

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function buildQuery(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) sp.set(k, v);
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

function normalizeWeekKey(value: string): string {
  return formatLocalDateKey(getMonday(parseLocalDateKey(value)));
}

/**
 * Whether a week has passed its editing deadline. Date arithmetic, not stored
 * state — nothing has to run to lock a week, and the server action applies the
 * same rule, so a stale tab cannot save into a closed week.
 *
 * One extra input: the unlock grants this teacher holds for weekly attendance.
 * `saveAralWeeklyAttendance` consults `findActiveUnlock` before refusing a
 * closed week, so the panel must see the same set or it would render a granted
 * week as read-only and the teacher could never start typing the save the
 * server would accept.
 */
function lockInfo(
  weekKey: string,
  unlockedWeeks: string[],
  lockingEnabled: boolean
) {
  const deadline = attendanceDeadline(parseLocalDateKey(weekKey));
  // The deadline is still computed and still shown when locking is on. With the
  // switch off it is not a lock at all, so nothing past it is closed and no
  // grant is needed — a grant would be meaningless where nothing is refused.
  const pastDeadline = lockingEnabled && schoolToday() > deadline;
  const granted = pastDeadline && unlockedWeeks.includes(weekKey);
  return { deadline, granted, locked: pastDeadline && !granted };
}

type Props = {
  gradeId: string;
  basePath: string;
  initialWeekKey: string;
  section: LearnerListSectionFilter;
  showSection: boolean;
  schoolId?: string;
  learners: WeeklyAttendanceGridLearner[];
  initialExisting: WeeklyAttendanceGridExisting[];
  initialHolidayKeys: string[];
  readOnly?: boolean;
  /** Week keys (Mondays, `YYYY-MM-DD`) this teacher may still edit past the deadline. */
  unlockedWeeks?: string[];
  /**
   * Whether deadlines are being enforced at all (`submissions.locking`).
   *
   * A separate flag rather than a wider `unlockedWeeks`, because week keys
   * cannot be enumerated — "every week is open" is not expressible as a list.
   * Defaults to true so a caller that has not been taught about the switch keeps
   * the pre-switch behaviour rather than silently unlocking everything.
   */
  lockingEnabled?: boolean;
  /**
   * Set on the all-grades page: one grid for every grade, each learner carrying
   * its own `gradeId`. Holidays are kept per grade, because a holiday one grade
   * keeps must lock only that grade's rows. Absent on the per-grade page.
   */
  allGrades?: { holidayKeysByGrade: Record<string, string[]> };
  /** Every grade this teacher works in, with its sections, for the advisory filter. */
  advisoryGroups?: AralAdvisoryGroup[];
};

export function AralWeeklyAttendancePanel({
  gradeId,
  basePath,
  initialWeekKey,
  section,
  showSection,
  schoolId,
  learners,
  initialExisting,
  initialHolidayKeys,
  readOnly,
  unlockedWeeks = [],
  lockingEnabled = true,
  allGrades,
  advisoryGroups = [],
}: Props) {
  const isAllGrades = allGrades !== undefined;
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  /** Week shown in the nav — updates immediately on click. */
  const [pickerWeek, setPickerWeek] = useState(initialWeekKey);
  /** Week whose records are currently in the grid. */
  const [loadedWeek, setLoadedWeek] = useState(initialWeekKey);
  const [existing, setExisting] = useState(initialExisting);
  const [holidayKeysByGrade, setHolidayKeysByGrade] = useState(
    allGrades?.holidayKeysByGrade ?? {}
  );
  const [gradeHolidayKeys, setHolidayKeys] = useState(initialHolidayKeys);
  const [loading, setLoading] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [dirty, setDirty] = useState(false);
  /** Mirrored out of the grid so the toolbar's Bulk Actions can show a count. */
  const [selectedCount, setSelectedCount] = useState(0);
  // Sort is client-side and lives in state rather than the URL. This grid is
  // not paginated — every learner is already on screen — and the grid holds
  // unsaved marks in state keyed by learner id, so reordering the array cannot
  // disturb them while a navigation would discard them. See
  // `src/lib/aral/grid-sorts.ts`.
  const [sort, setSort] = useState<AralAttendanceSort>(
    ARAL_ATTENDANCE_SORTS.fallback
  );
  const formRef = useRef<AralWeeklyAttendanceGridFormHandle>(null);
  const desiredWeekRef = useRef(initialWeekKey);
  const requestIdRef = useRef(0);
  const loadedWeekRef = useRef(initialWeekKey);

  // The banner follows the week the teacher asked for; the grid follows the week
  // whose rows have arrived. While a fetch is in flight those differ, and the
  // "Loading week…" overlay is what says so.
  const picked = lockInfo(pickerWeek, unlockedWeeks, lockingEnabled);
  const gridLocked = lockInfo(loadedWeek, unlockedWeeks, lockingEnabled).locked;
  const actionsLocked = Boolean(readOnly || loading || savePending);

  const sharedParams = {
    schoolId,
    section: section !== "all" ? section : undefined,
  };

  function loadWeek(nextWeek: string, syncUrl: boolean) {
    const normalized = normalizeWeekKey(nextWeek);
    if (normalized === desiredWeekRef.current) {
      if (syncUrl) {
        const qs = buildQuery({ ...sharedParams, week: normalized });
        startTransition(() => {
          router.replace(`${basePath}${qs}`, { scroll: false });
        });
      }
      return;
    }

    desiredWeekRef.current = normalized;
    setPickerWeek(normalized);
    setLoading(true);

    if (syncUrl) {
      const qs = buildQuery({ ...sharedParams, week: normalized });
      startTransition(() => {
        router.replace(`${basePath}${qs}`, { scroll: false });
      });
    }

    const requestId = ++requestIdRef.current;
    void (async () => {
      const res = await callAction(async () => {
        if (!isAllGrades) {
          return fetchAralAttendanceForWeek({
            gradeId,
            weekKey: normalized,
            section: section !== "all" ? section : undefined,
            schoolId,
          });
        }
        const all = await fetchAralAttendanceAllGradesForWeek({
          weekKey: normalized,
          schoolId,
          section: section !== "all" ? section : undefined,
        });
        if (!all.ok) return all;
        return {
          ok: true as const,
          data: {
            records: all.data.records,
            holidayKeys: [] as string[],
            holidayKeysByGrade: all.data.holidayKeysByGrade,
          },
        };
      });
      if (requestId !== requestIdRef.current) return;
      if (!res.ok) {
        toastFailure(res);
        // Roll the picker and URL back to the week the grid still shows, so
        // they agree and choosing the same week again retries the fetch.
        desiredWeekRef.current = loadedWeekRef.current;
        setPickerWeek(loadedWeekRef.current);
        const qs = buildQuery({ ...sharedParams, week: loadedWeekRef.current });
        startTransition(() => {
          router.replace(`${basePath}${qs}`, { scroll: false });
        });
        setLoading(false);
        return;
      }
      setExisting(res.data.records);
      setHolidayKeys(res.data.holidayKeys);
      if ("holidayKeysByGrade" in res.data) {
        setHolidayKeysByGrade(res.data.holidayKeysByGrade);
      }
      loadedWeekRef.current = normalized;
      setLoadedWeek(normalized);
      setLoading(false);
    })();
  }

  function navigateTo(nextWeek: string) {
    const normalized = normalizeWeekKey(nextWeek);
    if (normalized === desiredWeekRef.current) return;
    runGuarded(() => loadWeek(normalized, true));
  }

  // Browser back/forward: adopt the URL week and fetch that week's records.
  const urlWeekParam = searchParams.get("week");
  useEffect(() => {
    const urlWeek =
      urlWeekParam && DATE_KEY_RE.test(urlWeekParam)
        ? normalizeWeekKey(urlWeekParam)
        : initialWeekKey;
    if (urlWeek === desiredWeekRef.current) return;
    loadWeek(urlWeek, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- URL/week identity only
  }, [urlWeekParam, initialWeekKey]);

  // Saved absences for the loaded week, for the "Absences this week" option.
  // Built from the server records, never the live grid state: sorting on what
  // the teacher is currently typing would move a row out from under the cursor.
  const absencesByLearner = useMemo(() => {
    const counts = new Map<string, number>();
    for (const record of existing) {
      if (record.status !== "ABSENT") continue;
      counts.set(record.learnerId, (counts.get(record.learnerId) ?? 0) + 1);
    }
    return counts;
  }, [existing]);

  // All grades: each row learns its own grade's holidays, and only a day every
  // grade on screen keeps as a holiday locks the whole column.
  const gridLearners = useMemo(
    () =>
      isAllGrades
        ? learners.map((l) => ({
            ...l,
            holidayKeys: (l.gradeId && holidayKeysByGrade[l.gradeId]) || [],
          }))
        : learners,
    [isAllGrades, learners, holidayKeysByGrade]
  );
  const holidayKeys = useMemo(
    () =>
      isAllGrades
        ? commonHolidayKeys(
            holidayKeysByGrade,
            learners.flatMap((l) => (l.gradeId ? [l.gradeId] : []))
          )
        : gradeHolidayKeys,
    [isAllGrades, holidayKeysByGrade, learners, gradeHolidayKeys]
  );

  const sortedLearners = useMemo(
    () => sortAttendanceLearners(gridLearners, sort, absencesByLearner),
    [gridLearners, sort, absencesByLearner]
  );

  // Section is only an option where this grade actually has sections — with
  // none, every row would read "—" and the option would sort nothing.
  const sortOptions = showSection
    ? ARAL_ATTENDANCE_SORTS.options
    : ARAL_ATTENDANCE_SORTS.options.filter((o) => o.value !== "section");

  const deadlineLabel = formatLongDate(picked.deadline);
  const canSave = !readOnly && !picked.locked && learners.length > 0;

  // The cards track the week currently loaded in the grid, not the one the
  // picker shows mid-fetch, so the numbers only change once the new week's
  // records have actually arrived.
  const weekStats = computeWeekStats({
    learnerCount: learners.length,
    records: existing,
    holidayKeys,
    weekStartKey: loadedWeek,
  });

  // Weeks the picker offers: this week back through the history, newest first,
  // plus whatever week is on screen if the prev/next buttons walked outside it.
  const weekOptions = weekPickerKeys(
    formatLocalDateKey(getMonday(schoolToday())),
    WEEK_PICKER_HISTORY,
    pickerWeek
  ).map((key) => ({ value: key, label: formatWeekOption(key) }));

  return (
    <>
      <UnsavedGridGuard
        dirty={dirty}
        saving={savePending}
        what="attendance marks"
        onSave={async () => (await formRef.current?.persist()) ?? false}
        onDiscard={() => formRef.current?.discard()}
      />
      <div className="mb-4">
        <AttendanceWeekStats stats={weekStats} />
      </div>

      <section
        className="mb-4 rounded-lg border border-aral-200 bg-aral-50/70 p-4 dark:border-aral-900/60 dark:bg-aral-950/30"
        aria-label="Week status"
      >
        <div
          className={cn(
            "grid gap-3 sm:gap-4 sm:grid-cols-3",
            // With locking off there are only two panels; two-up on a phone
            // matches the mockup instead of stacking a row each.
            lockingEnabled ? "grid-cols-1" : "grid-cols-2"
          )}
        >
          <BannerItem
            icon={
              <span
                className={cn(
                  "mt-1 size-2.5 shrink-0 rounded-full",
                  picked.granted
                    ? "bg-aral-500"
                    : picked.locked
                      ? "bg-muted-foreground"
                      : "bg-success-500"
                )}
                aria-hidden
              />
            }
            title={
              picked.granted
                ? "Week reopened"
                : picked.locked
                  ? "Week locked"
                  : "Week open"
            }
            body={
              picked.granted
                ? "Past its deadline, but an unlock grant from your division admin reopened it. Editing is available while the grant is active."
                : picked.locked
                  ? "This week is past its deadline and can no longer be edited."
                  : "Attendance entry and editing are currently available."
            }
          />
          {/*
            With locking switched off the deadline is not a deadline, so the two
            panels that explain it are replaced rather than left to state a rule
            nothing enforces. Nothing is more confusing than a banner counting
            down to a lock that will never happen.
          */}
          {lockingEnabled ? (
            <>
              <BannerItem
                icon={<CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />}
                title="Editing deadline"
                body={`${deadlineLabel} (${ATTENDANCE_EDIT_GRACE_DAYS} days after the week ends)`}
              />
              <BannerItem
                icon={<Lock className="mt-0.5 size-4 shrink-0" aria-hidden />}
                title="Auto-lock"
                body="After the deadline, this week locks itself."
              />
            </>
          ) : (
            <BannerItem
              icon={<Lock className="mt-0.5 size-4 shrink-0" aria-hidden />}
              title="No editing deadline"
              body="Weekly attendance is open for the whole programme right now. Any week can be edited."
            />
          )}
        </div>
      </section>

      <Card>
        <AralDateNav
          value={pickerWeek}
          onNavigate={navigateTo}
          label="Select Week"
          prevLabel="Previous week"
          nextLabel="Next week"
          options={weekOptions}
          snapToMonday
          pending={loading}
          filter={
              <>
                {/* One grouped advisory filter (grade headings over their
                    sections) replaces the grade and section selects. */}
                <AralAdvisoryFilter
                  groups={advisoryGroups}
                  value={section}
                  schoolId={schoolId}
                  allHref={ALL_GRADES_ATTENDANCE_PATH}
                  pathForGrade={(id) => `/teacher/aral/${id}/attendance`}
                  preserveParams={{ week: pickerWeek }}
                  currentGradeId={isAllGrades ? undefined : gradeId}
                  className="w-full max-sm:col-span-2 sm:w-56"
                />
                <Select
                  value={sort}
                  onValueChange={(value) => setSort(value as AralAttendanceSort)}
                >
                  <SelectTrigger
                    id="aral-attendance-sort"
                    aria-label="Sort by"
                    className="h-11 w-full gap-1.5 max-sm:col-span-2 sm:w-56 lg:h-9"
                  >
                    <span className="text-muted-foreground">Sort by</span>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {sortOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
          }
          actions={
            <>
              {canSave ? (
                <>
                  <BulkAttendanceActions
                    selectedCount={selectedCount}
                    disabled={actionsLocked}
                    onApply={(action) => formRef.current?.applyBulk(action)}
                  />
                  <UnsavedChangesBadge dirty={dirty} />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => formRef.current?.save()}
                    disabled={actionsLocked}
                    loading={savePending}
                    loadingText="Saving…"
                    className="h-11 lg:h-9"
                  >
                    <Save className="h-4 w-4" aria-hidden />
                    Save attendance
                  </Button>
                </>
              ) : null}
            </>
          }
        />

        <CardContent className="relative p-0">
          <div
            className={cn(
              "transition-opacity duration-fast",
              loading && "pointer-events-none opacity-60"
            )}
            aria-busy={loading}
          >
            <AralWeeklyAttendanceGridForm
              key={loadedWeek}
              ref={formRef}
              gradeId={gradeId}
              weekStartKey={loadedWeek}
              learners={sortedLearners}
              existing={existing}
              holidayKeys={holidayKeys}
              showSection={showSection}
              readOnly={readOnly || loading || gridLocked}
              onSavePendingChange={setSavePending}
              onSelectionChange={setSelectedCount}
              onDirtyChange={setDirty}
            />
          </div>
          {loading && (
            <div className="pointer-events-none absolute inset-0 flex items-start justify-center pt-10">
              <span className="rounded-md bg-background/90 px-3 py-1.5 text-xs text-muted-foreground shadow-sm ring-1 ring-border">
                Loading week…
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <InfoCard
          icon={<CalendarDays className="size-4" aria-hidden />}
          title="About weekly attendance"
          body={
            lockingEnabled
              ? "Record each learner's attendance for every school day in the selected week, then save. You can keep editing until the deadline."
              : "Record each learner's attendance for every school day in the selected week, then save. You can keep editing any week."
          }
        />
        <InfoCard
          icon={<Lock className="size-4" aria-hidden />}
          title={lockingEnabled ? "Auto-lock after deadline" : "No auto-lock"}
          body={
            lockingEnabled
              ? `After ${deadlineLabel}, this week's attendance locks and can no longer be edited.`
              : "Editing deadlines are switched off for the programme. Your division admin can switch them back on."
          }
        />
      </div>
    </>
  );
}

function BannerItem({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="flex gap-2.5">
      <span className="text-aral-strong">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-aral-900 dark:text-aral-100 sm:text-sm">
          {title}
        </p>
        <p className="mt-0.5 text-xs leading-snug text-aral-900/75 dark:text-aral-100/75 sm:text-sm sm:leading-relaxed">
          {body}
        </p>
      </div>
    </div>
  );
}

function InfoCard({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="flex gap-3 rounded-lg border border-aral-200 bg-aral-50/70 p-4 dark:border-aral-900/60 dark:bg-aral-950/30">
      <span
        className="flex size-9 shrink-0 items-center justify-center rounded-md icon-glass text-aral-strong"
        aria-hidden
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-aral-900 dark:text-aral-100">
          {title}
        </p>
        <p className="mt-0.5 text-sm leading-relaxed text-aral-900/75 dark:text-aral-100/75">
          {body}
        </p>
      </div>
    </div>
  );
}
