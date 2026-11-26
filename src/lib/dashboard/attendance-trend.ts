import { addDays, formatLocalDateKey, parseLocalDateKey } from "@/lib/date-keys";

/**
 * The Super Admin attendance trend in three ranges, shaped from per-day status
 * counts. Pure, so the range rules are unit-tested without a database.
 *
 * - `week`: one point per day for the last 7 days.
 * - `month`: one point per day for the last 30 days (the default view).
 * - `schoolYear`: one point per week since the school year started, labelled
 *   with that week's Monday. A day-by-day line over a whole year is too dense
 *   to read.
 *
 * Every range counts Monday to Thursday only.
 */

export type AttendancePoint = { date: string; present: number; absent: number; excused: number };
export type AttendanceRange = "week" | "month" | "schoolYear";
export type AttendanceTrend = Record<AttendanceRange, AttendancePoint[]>;

/** Day key ("YYYY-MM-DD") → status → marks, e.g. `{ PRESENT: 12, ABSENT: 2 }`. */
export type StatusByDay = ReadonlyMap<string, Readonly<Record<string, number>>>;

/** Days the month view covers; also the oldest day the query must fetch. */
export const MONTH_WINDOW_DAYS = 30;
const WEEK_WINDOW_DAYS = 7;

/** 0 = Sunday … 6 = Saturday, read from the key itself so the runtime TZ never shifts it. */
function weekdayOf(key: string): number {
  return new Date(`${key}T00:00:00Z`).getUTCDay();
}

const isMonToThu = (key: string) => {
  const d = weekdayOf(key);
  return d >= 1 && d <= 4;
};

function pointFor(label: string, keys: readonly string[], byDay: StatusByDay): AttendancePoint {
  const point = { date: label, present: 0, absent: 0, excused: 0 };
  for (const key of keys) {
    const s = byDay.get(key);
    if (!s) continue;
    point.present += s.PRESENT ?? 0;
    point.absent += s.ABSENT ?? 0;
    point.excused += s.EXCUSED ?? 0;
  }
  return point;
}

function dailyPoints(byDay: StatusByDay, today: Date, days: number): AttendancePoint[] {
  const out: AttendancePoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = formatLocalDateKey(addDays(today, -i));
    if (!isMonToThu(key)) continue;
    out.push(pointFor(key.slice(5), [key], byDay));
  }
  return out;
}

function weeklyPoints(byDay: StatusByDay, today: Date, startKey: string | null): AttendancePoint[] {
  const todayKey = formatLocalDateKey(today);
  if (!startKey || startKey > todayKey) return [];
  const start = parseLocalDateKey(startKey);
  // Back up to that week's Monday.
  let monday = addDays(start, -((weekdayOf(startKey) + 6) % 7));
  const out: AttendancePoint[] = [];
  while (formatLocalDateKey(monday) <= todayKey) {
    const keys: string[] = [];
    for (let d = 0; d < 4; d++) {
      const key = formatLocalDateKey(addDays(monday, d));
      if (key >= startKey && key <= todayKey) keys.push(key);
    }
    out.push(pointFor(formatLocalDateKey(monday).slice(5), keys, byDay));
    monday = addDays(monday, 7);
  }
  return out;
}

export function shapeAttendanceTrend(
  byDay: StatusByDay,
  today: Date,
  schoolYearStart: string | null
): AttendanceTrend {
  return {
    week: dailyPoints(byDay, today, WEEK_WINDOW_DAYS),
    month: dailyPoints(byDay, today, MONTH_WINDOW_DAYS),
    schoolYear: weeklyPoints(byDay, today, schoolYearStart),
  };
}
