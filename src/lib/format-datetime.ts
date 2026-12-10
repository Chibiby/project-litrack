import { SCHOOL_TIME_ZONE } from "@/lib/date-keys";

const dateTimeFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: SCHOOL_TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

const dateFormat = new Intl.DateTimeFormat("en-PH", {
  timeZone: SCHOOL_TIME_ZONE,
  dateStyle: "medium",
});

/** Fixed locale and zone so SSR (UTC on Workers) and the PH browser agree. */
export function formatSchoolDateTime(value: Date | string | number): string {
  return dateTimeFormat.format(new Date(value));
}

const stampFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: SCHOOL_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** "YYYY-MM-DD HH:MM:SS" in Manila time, for log tables. */
export function formatSchoolTimestamp(value: Date | string | number): string {
  const p = Object.fromEntries(
    stampFormat.formatToParts(new Date(value)).map((part) => [part.type, part.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/** "YYYY-MM-DD" of the Manila calendar day the instant falls on. */
export function formatSchoolDateKey(value: Date | string | number): string {
  const p = Object.fromEntries(
    stampFormat.formatToParts(new Date(value)).map((part) => [part.type, part.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

export function formatSchoolDate(value: Date | string | number): string {
  return dateFormat.format(new Date(value));
}

const historyDateFormat = new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", dateStyle: "medium" });

/** A date-only column (stored at UTC midnight) as "Nov 1, 2026", never shifted a day. */
export function formatHistoryDate(value: Date): string {
  return historyDateFormat.format(value);
}

const historyMonthFormat = new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", month: "long", year: "numeric" });

/**
 * A reading level's period. The monthly sheet stores the 1st of its month
 * ("November 2026"); older weekly rows store a Monday ("Week of Nov 3, 2026").
 */
export function formatHistoryPeriod(start: Date): string {
  return start.getUTCDate() === 1 ? historyMonthFormat.format(start) : `Week of ${formatHistoryDate(start)}`;
}
