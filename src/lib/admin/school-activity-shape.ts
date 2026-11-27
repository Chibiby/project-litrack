import { NO_DISTRICT_LABEL } from "@/lib/summary/shape/rollup";

/**
 * Which schools count as "active" on the admin Schools and District Admins
 * pages (owner rules 2026-11-27). Pure; the query lives in `school-activity.ts`.
 *
 * A school is active over a range when BOTH hold:
 * - at least half of its active accounts (School Head and approved teachers)
 *   signed in during the range, and
 * - at least half of its enrolled learners have complete data (nutritional
 *   status, and the English reading profile where the grade records English).
 */

/** The chart's range picker; `30d` is the default. */
export const ACTIVITY_RANGES = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  sy: "This school year",
} as const;
export type ActivityRange = keyof typeof ACTIVITY_RANGES;
export const DEFAULT_ACTIVITY_RANGE: ActivityRange = "30d";

/** `?activity=` to a range; anything unknown is the default. */
export function parseActivityRange(raw: string | undefined | null): ActivityRange {
  return raw && raw in ACTIVITY_RANGES ? (raw as ActivityRange) : DEFAULT_ACTIVITY_RANGE;
}

/** Share of accounts that must have signed in. */
export const SIGN_IN_SHARE = 0.5;
/** Share of learners whose data must be complete. */
export const COMPLETE_DATA_SHARE = 0.5;

export type SchoolActivityRow = {
  schoolId: string;
  district: string | null;
  /** Active School Head and approved teacher accounts. */
  accounts: number;
  /** Of those, how many signed in during each range. */
  signedIn: Record<ActivityRange, number>;
  /** Enrolled learners. */
  learners: number;
  /** Learners with incomplete data. */
  incomplete: number;
};

export function isSchoolActive(row: SchoolActivityRow, range: ActivityRange): boolean {
  if (row.accounts <= 0 || row.learners <= 0) return false;
  const signedIn = row.signedIn[range] / row.accounts;
  const complete = (row.learners - row.incomplete) / row.learners;
  return signedIn >= SIGN_IN_SHARE && complete >= COMPLETE_DATA_SHARE;
}

/**
 * The district a school is charted under: numbered parts of one municipality
 * ("Malungon 1" to "Malungon 4", "Glan II") are one entry ("Malungon").
 */
export function districtGroup(district: string | null | undefined): string {
  const name = (district ?? "").trim().replace(/\s+/g, " ");
  if (!name) return NO_DISTRICT_LABEL;
  return name.replace(/[\s-]+(\d+|I{1,3}|IV|V|VI{0,3}|IX|X)$/i, "").trim() || name;
}

export type DistrictActivity = { district: string; active: number; schools: number };

/** Active schools per district group, most active first, then by name. */
export function activeByDistrict(rows: readonly SchoolActivityRow[], range: ActivityRange): DistrictActivity[] {
  const byDistrict = new Map<string, DistrictActivity>();
  for (const row of rows) {
    const district = districtGroup(row.district);
    const entry = byDistrict.get(district) ?? { district, active: 0, schools: 0 };
    entry.schools += 1;
    if (isSchoolActive(row, range)) entry.active += 1;
    byDistrict.set(district, entry);
  }
  return [...byDistrict.values()].sort((a, b) => b.active - a.active || a.district.localeCompare(b.district));
}

/** Weight of the covered schools' activity in a District Admin's rating. */
export const RATING_SCHOOL_WEIGHT = 0.7;
/** Weight of the admin's own sign-in recency. */
export const RATING_SIGN_IN_WEIGHT = 0.3;
/** A sign-in this many days old or older scores 0 for recency. */
export const SIGN_IN_RECENCY_DAYS = 30;

/**
 * A District Admin's activity rating, 0 to 100: 70% the share of the schools
 * they cover that are active over the last 30 days, 30% how recently they
 * signed in (today scores full, 30 days or never scores 0).
 */
export function districtAdminRating(args: {
  coveredSchools: number;
  activeSchools: number;
  lastLoginAt: Date | null;
  now: Date;
}): number {
  const schoolShare = args.coveredSchools > 0 ? args.activeSchools / args.coveredSchools : 0;
  const days = args.lastLoginAt ? (args.now.getTime() - args.lastLoginAt.getTime()) / 86_400_000 : Infinity;
  const recency = Math.max(0, Math.min(1, 1 - days / SIGN_IN_RECENCY_DAYS));
  return Math.round((RATING_SCHOOL_WEIGHT * schoolShare + RATING_SIGN_IN_WEIGHT * recency) * 100);
}

export type DistrictAdminInput = {
  id: string;
  name: string;
  /** Assigned districts, as stored on the schools. */
  districts: string[];
  lastLoginAt: Date | null;
};

export type RatedDistrictAdmin = {
  id: string;
  name: string;
  rating: number;
  coveredSchools: number;
  activeSchools: number;
};

/**
 * Every admin's rating (`districtAdminRating`), schools active over the last
 * 30 days, highest first, then by name.
 */
export function rateDistrictAdmins(
  admins: readonly DistrictAdminInput[],
  rows: readonly SchoolActivityRow[],
  now: Date
): RatedDistrictAdmin[] {
  const byDistrict = new Map<string, { schools: number; active: number }>();
  for (const row of rows) {
    if (!row.district) continue;
    const entry = byDistrict.get(row.district) ?? { schools: 0, active: 0 };
    entry.schools += 1;
    if (isSchoolActive(row, "30d")) entry.active += 1;
    byDistrict.set(row.district, entry);
  }
  return admins
    .map((admin) => {
      let coveredSchools = 0;
      let activeSchools = 0;
      for (const district of new Set(admin.districts)) {
        const entry = byDistrict.get(district);
        if (!entry) continue;
        coveredSchools += entry.schools;
        activeSchools += entry.active;
      }
      return {
        id: admin.id,
        name: admin.name,
        coveredSchools,
        activeSchools,
        rating: districtAdminRating({ coveredSchools, activeSchools, lastLoginAt: admin.lastLoginAt, now }),
      };
    })
    .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
}

/**
 * The chart's entries: the top `top` admins by rating, then one "Others"
 * entry holding the rest's average rating.
 */
export function topAdminsWithOthers(
  rated: readonly RatedDistrictAdmin[],
  top = 5
): { name: string; value: number; hint: string }[] {
  const head = rated.slice(0, top).map((a) => ({
    name: a.name,
    value: a.rating,
    hint: `${a.activeSchools} of ${a.coveredSchools} schools active`,
  }));
  const rest = rated.slice(top);
  if (rest.length === 0) return head;
  const average = Math.round(rest.reduce((sum, a) => sum + a.rating, 0) / rest.length);
  return [...head, { name: `Others (${rest.length})`, value: average, hint: "Average rating" }];
}
