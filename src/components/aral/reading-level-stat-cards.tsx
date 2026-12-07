"use client";

import { BarChart3, ClipboardList, TrendingUp, Users } from "lucide-react";
import { AralReportStatGroup } from "@/components/aral/aral-report-stat-group";
import type { StatTone } from "@/components/dashboard/teacher/stat-cards";
import type { ReadingLevelStats } from "@/lib/aral/reading-level-stats";
import { cn } from "@/lib/utils";

/** The month status pill, coloured by the panel's own `monthStatus().tone`. */
const STATUS_PILL: Partial<Record<StatTone, string>> = {
  emerald: "bg-success-500/15 text-success-700 dark:text-success-300",
  amber: "bg-warning-500/15 text-warning-700 dark:text-warning-300",
  primary: "bg-primary/15 text-primary dark:text-blue-300",
  violet: "bg-aral-500/15 text-aral-700 dark:text-aral-200",
  neutral: "bg-muted text-muted-foreground",
};

/**
 * The Monthly Reading Level figures, in the Learners page's stat-group shape
 * (owner request 2026-12-07): learners with the month's status under the
 * count, four breakdown cards, and a ring of assessed learners per level.
 * `levels` comes from `readingLevelEntries` over the month's records.
 */
export function ReadingLevelStatCards({
  stats,
  levels,
  statusLabel,
  statusBody,
  statusTone,
  monthLabel,
}: {
  stats: ReadingLevelStats;
  levels: { name: string; value: number }[];
  /** e.g. "Open" / "Locked" / "Past due": the panel's own `monthStatus().label`. */
  statusLabel: string;
  /** The panel's own `monthStatus().body`. */
  statusBody: string;
  /** The panel's own `monthStatus().tone`: the colour cue the label alone cannot carry. */
  statusTone: StatTone;
  /** `formatMonthLabel(pickerMonth)`. */
  monthLabel: string;
}) {
  const withLevel = levels.reduce((sum, l) => sum + l.value, 0);
  return (
    <AralReportStatGroup
      title="ARAL learners"
      total={stats.total}
      hint={
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-2xs font-semibold",
              STATUS_PILL[statusTone] ?? STATUS_PILL.neutral
            )}
          >
            {statusLabel}
          </span>
          <span>{statusBody}</span>
        </p>
      }
      cards={[
        { label: "Assessed", value: `${stats.assessed} / ${stats.total}`, icon: Users },
        { label: "Pending assessments", value: stats.pending, icon: ClipboardList },
        { label: "Completion rate", value: `${stats.completionPct}%`, icon: BarChart3 },
        { label: "Average level", value: stats.averageLabel ?? "—", icon: TrendingUp },
      ]}
      ring={{
        title: `${monthLabel} reading levels`,
        entries: levels,
        centre: String(withLevel),
        centreLabel: "with a level",
        footnote: "Each learner's English and Filipino levels are averaged to one level.",
      }}
    />
  );
}
