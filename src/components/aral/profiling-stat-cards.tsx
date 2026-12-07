"use client";

import { BarChart3, CalendarClock, CheckCircle2, ClipboardList } from "lucide-react";
import { AralReportStatGroup } from "@/components/aral/aral-report-stat-group";
import type { ProfilingStats } from "@/lib/aral/profiling-stats";

/**
 * The ARAL Profiling figures, in the Learners page's stat-group shape (owner
 * request 2026-12-07): ARAL learners with four breakdown cards, beside a ring
 * of completed and pending profiles.
 */
export function ProfilingStatCards({ stats }: { stats: ProfilingStats }) {
  return (
    <AralReportStatGroup
      title="Total ARAL learners"
      total={stats.total}
      hint="Learners for profiling"
      cards={[
        { label: "Completed profiles", value: `${stats.completed} / ${stats.total}`, icon: CheckCircle2 },
        { label: "Pending profiles", value: stats.pending, icon: ClipboardList },
        { label: "Completion rate", value: `${stats.completionPct}%`, icon: BarChart3 },
        { label: "Last updated", value: stats.lastUpdatedDisplay, icon: CalendarClock },
      ]}
      ring={{
        title: "Profile progress",
        entries: [
          { name: "Completed", value: stats.completed },
          { name: "Pending", value: stats.pending },
        ],
        centre: `${stats.completionPct}%`,
        centreLabel: "profiled",
        footnote: stats.hint,
      }}
    />
  );
}
