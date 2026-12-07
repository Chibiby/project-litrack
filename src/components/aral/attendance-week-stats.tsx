"use client";

import { CalendarDays, CheckCircle2, Percent, XCircle } from "lucide-react";
import { AralReportStatGroup } from "@/components/aral/aral-report-stat-group";
import type { WeekStats } from "@/lib/attendance/week-stats";

/**
 * The Weekly Attendance figures, in the Learners page's stat-group shape
 * (owner request 2026-12-07): ARAL learners in view with four breakdown cards,
 * beside a ring of the week's marks by status. `marks` comes from
 * `weekMarkEntries` over the same records as `stats`.
 */
export function AttendanceWeekStats({
  stats,
  marks,
}: {
  stats: WeekStats;
  marks: { name: string; value: number }[];
}) {
  const completionPct =
    stats.schoolDays > 0 ? Math.round((stats.daysRecorded / stats.schoolDays) * 100) : 0;
  const absent = marks.find((m) => m.name === "Absent")?.value ?? 0;
  return (
    <AralReportStatGroup
      title="ARAL learners in view"
      total={stats.learnerCount}
      hint={`${stats.schoolDays} school day${stats.schoolDays === 1 ? "" : "s"} this week`}
      cards={[
        { label: "Present marks", value: `${stats.presentMarks} / ${stats.possible}`, icon: CheckCircle2 },
        { label: "Absent marks", value: absent, icon: XCircle },
        { label: "Attendance rate", value: `${stats.ratePct}%`, icon: Percent },
        { label: "Week completion", value: `${completionPct}%`, icon: CalendarDays },
      ]}
      ring={{
        title: "This week's marks",
        entries: marks,
        centre: `${stats.ratePct}%`,
        centreLabel: "attendance rate",
        footnote: `${stats.daysRecorded} of ${stats.schoolDays} days fully recorded. Weekends and holidays are left out.`,
      }}
    />
  );
}
