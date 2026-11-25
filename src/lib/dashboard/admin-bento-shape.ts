import { addDays, formatLocalDateKey, parseLocalDateKey } from "@/lib/date-keys";

/**
 * The Super Admin dashboard's headline figures (the "bento" stat area), and
 * the pure rules that turn them into growth chips. The SQL lives in
 * `admin-bento.ts`; this file decides what the numbers mean, so tests pin it.
 */
export type BentoCounts = {
  enrolledLearners: number;
  aralLearners: number;
  aralTutors: number;
  completeDataSchools: number;
  noDataSchools: number;
  notUpdatedSchools: number;
  discrepancySchools: number;
};

export type BentoKey = keyof BentoCounts;

/** Days back the growth chips compare against. */
export const GROWTH_WINDOW_DAYS = 7;

/**
 * Which way is good for each figure. A drop in schools with no data, not
 * updated or with discrepancies is good news, so it reads green.
 */
export const HIGHER_IS_GOOD: Record<BentoKey, boolean> = {
  enrolledLearners: true,
  aralLearners: true,
  aralTutors: true,
  completeDataSchools: true,
  noDataSchools: false,
  notUpdatedSchools: false,
  discrepancySchools: false,
};

/**
 * Learner figures read best as a percentage; school counts are small, so a
 * percentage there exaggerates ("+100%" for one school). Those show the count.
 */
const PERCENT_KEYS: ReadonlySet<BentoKey> = new Set([
  "enrolledLearners",
  "aralLearners",
  "aralTutors",
]);

export type GrowthChip = {
  direction: "up" | "down" | "flat";
  /** "5%" or "3", without a sign: the arrow carries the direction. */
  amount: string;
  tone: "good" | "bad" | "neutral";
};

/** The local date key the chips compare today against. */
export function growthBaselineKey(todayKey: string): string {
  return formatLocalDateKey(addDays(parseLocalDateKey(todayKey), -GROWTH_WINDOW_DAYS));
}

/** One chip: `now` against `before`, worded for that figure. */
export function growthChip(key: BentoKey, now: number, before: number): GrowthChip {
  const diff = now - before;
  const direction = diff > 0 ? "up" : diff < 0 ? "down" : "flat";
  const tone =
    direction === "flat" ? "neutral" : (diff > 0) === HIGHER_IS_GOOD[key] ? "good" : "bad";
  // A percentage of zero is undefined, so a figure that started at 0 shows the count.
  const amount =
    PERCENT_KEYS.has(key) && before > 0
      ? `${formatPercent((Math.abs(diff) / before) * 100)}%`
      : Math.abs(diff).toLocaleString("en-US");
  return { direction, amount, tone };
}

function formatPercent(pct: number): string {
  if (pct === 0) return "0";
  if (pct < 0.1) return "<0.1";
  return pct < 10 ? pct.toFixed(1).replace(/\.0$/, "") : Math.round(pct).toString();
}

/** Every chip, or none for a figure the baseline does not have. */
export function growthChips(
  now: Partial<BentoCounts>,
  before: BentoCounts | null
): Partial<Record<BentoKey, GrowthChip>> {
  if (!before) return {};
  const chips: Partial<Record<BentoKey, GrowthChip>> = {};
  for (const key of Object.keys(HIGHER_IS_GOOD) as BentoKey[]) {
    const value = now[key];
    if (typeof value === "number") chips[key] = growthChip(key, value, before[key]);
  }
  return chips;
}

/** ARAL learners per ARAL tutor, one decimal; null when there is no tutor. */
export function learnersPerTutor(learners: number, tutors: number): number | null {
  if (tutors <= 0) return null;
  return Math.round((learners / tutors) * 10) / 10;
}

/**
 * The division's current school year: the label most schools have active
 * (ties go to the later label). Null when no school has an active year.
 */
export function pickCurrentSchoolYear(
  active: readonly { label: string; schools: number }[]
): string | null {
  let best: { label: string; schools: number } | null = null;
  for (const row of active) {
    if (
      !best ||
      row.schools > best.schools ||
      (row.schools === best.schools && row.label > best.label)
    ) {
      best = row;
    }
  }
  return best?.label ?? null;
}

/** The dropdown's labels: every known label, the current one included, newest first. */
export function schoolYearOptions(labels: readonly string[], current: string | null): string[] {
  const all = new Set(labels);
  if (current) all.add(current);
  return [...all].sort((a, b) => b.localeCompare(a));
}

/**
 * The chip for ARAL learners per tutor. Neither direction is plainly good
 * (fewer learners per tutor is lighter work, more may mean a tutor short), so
 * it is always neutral. Null when either side has no tutors.
 */
export function perTutorChip(now: BentoCounts | null, before: BentoCounts | null): GrowthChip | null {
  if (!now || !before) return null;
  const a = learnersPerTutor(now.aralLearners, now.aralTutors);
  const b = learnersPerTutor(before.aralLearners, before.aralTutors);
  if (a === null || b === null || b === 0) return null;
  const diff = a - b;
  return {
    direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat",
    amount: `${formatPercent((Math.abs(diff) / b) * 100)}%`,
    tone: "neutral",
  };
}
