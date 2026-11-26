"use client";

import { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { ChartCard } from "@/components/dashboard/chart-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { SmoothLineChart } from "@/components/dashboard/lazy-charts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { AttendanceRange, AttendanceTrend } from "@/lib/dashboard/attendance-trend";

const RANGES: { value: AttendanceRange; label: string; title: string; empty: string }[] = [
  {
    value: "month",
    label: "Last 30 days",
    title: "Attendance recorded (last 30 days, Mon–Thu)",
    empty: "No attendance in the last 30 days",
  },
  {
    value: "week",
    label: "Last 7 days",
    title: "Attendance recorded (last 7 days, Mon–Thu)",
    empty: "No attendance in the last 7 days",
  },
  {
    value: "schoolYear",
    label: "This school year",
    title: "Attendance recorded (this school year, per week, Mon–Thu)",
    empty: "No attendance this school year",
  },
];

const SERIES = [
  { key: "present", label: "Present", color: "hsl(var(--primary))" },
  { key: "absent", label: "Absent", color: "hsl(222 80% 42%)" },
  { key: "excused", label: "Excused", color: "hsl(199 89% 60%)" },
];

/**
 * The Super Admin attendance trend with a range picker in the card's top
 * right. All three ranges arrive with the page, so switching is instant.
 */
export function AttendanceTrendCard({ trend }: { trend: AttendanceTrend }) {
  const [range, setRange] = useState<AttendanceRange>("month");
  const current = RANGES.find((r) => r.value === range) ?? RANGES[0];
  const points = trend[range];
  const hasData = points.some((d) => d.present + d.absent + d.excused > 0);

  return (
    <ChartCard
      title={current.title}
      className="min-w-0 rounded-lg"
      action={
        <Select value={range} onValueChange={(next) => setRange(next as AttendanceRange)}>
          <SelectTrigger
            aria-label="Attendance range"
            className="h-11 w-auto gap-2 rounded-full border-transparent bg-card px-3 text-xs font-medium shadow-sm lg:h-8"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {RANGES.map((r) => (
              <SelectItem key={r.value} value={r.value}>
                {r.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      {!hasData ? (
        <EmptyState
          title={current.empty}
          description="The trend appears once teachers record attendance."
          icon={CalendarCheck}
        />
      ) : (
        <SmoothLineChart
          data={points.map(({ date, ...counts }) => ({ label: date, ...counts }))}
          series={SERIES}
        />
      )}
    </ChartCard>
  );
}
