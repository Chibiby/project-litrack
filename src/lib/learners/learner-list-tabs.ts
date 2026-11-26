import { defineSort } from "@/lib/sort/registry";

/**
 * The admin learner list's tabs (owner decision 2026-11-26). Client-safe: the
 * tab strip and the server query read the same values.
 *
 * - all: every learner still on a roll (not removed).
 * - aral: those of them in the ARAL program.
 * - ip: those of them who are Indigenous Peoples learners.
 * - removed: learners a school removed (archived); never counted in the cards.
 */
export const LEARNER_LIST_TABS = ["all", "aral", "ip", "removed"] as const;

export type LearnerListTab = (typeof LEARNER_LIST_TABS)[number];

export const LEARNER_LIST_TAB_LABELS: Record<LearnerListTab, string> = {
  all: "All learners",
  aral: "ARAL learners",
  ip: "IP learners",
  removed: "Removed learners",
};

/** Unknown or missing values mean no tab, so lists without tabs are unchanged. */
export function parseLearnerListTab(value: string | undefined): LearnerListTab | undefined {
  return LEARNER_LIST_TABS.find((t) => t === value);
}

/** The admin learner list's sorts (owner decision 2026-11-27). */
export const LEARNER_HUB_SORTS = defineSort(
  [
    { value: "alphabetical", label: "Name (A–Z)" },
    { value: "grade", label: "Grade" },
    { value: "school", label: "School" },
    { value: "date-added", label: "Date added" },
  ] as const,
  "alphabetical"
);

export type LearnerHubSort = (typeof LEARNER_HUB_SORTS.options)[number]["value"];
