import type { ReactNode } from "react";
import {
  CircleCheck,
  Clock,
  FileWarning,
  Scale,
  School,
  Sparkles,
  UserRoundCheck,
} from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { ChartCard } from "@/components/dashboard/chart-card";
import { AttendanceTrendCard } from "@/components/dashboard/admin/attendance-trend-card";
import { FadeScrollList } from "@/components/dashboard/admin/fade-scroll-list";
import { ChipLine, ComplianceRow, Figure, MiniCard } from "@/components/dashboard/admin/bento-stats";
import { StackedBarChart, SmoothLineChart } from "@/components/dashboard/lazy-charts";
import { SchoolAttentionPanel } from "./attention-panel";
import type { AttendancePoint } from "@/lib/dashboard/attendance-trend";
import type { AttentionItem } from "@/lib/dashboard/school-head-overview";

/**
 * The School Head dashboard in the Super Admin dashboard's layout (owner
 * 2026-12-01): the enrolled box with its ARAL trio, the four compliance rows,
 * Quick Actions and Needs your attention in the rail, then the grade chart,
 * the per-tutor list and the two trend charts.
 *
 * Every figure and label here is a PLACEHOLDER. The owner will decide which of
 * the classic dashboard's data goes in which slot; until then nothing on this
 * layout is real, so nothing links anywhere and nothing is fetched. Quick
 * Actions is the one real piece: it is the School Head's own panel.
 */

const NO_TREND = "Placeholder caption";

const GRADES = ["K", "G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9", "G10"];
const GRADE_BARS = GRADES.map((name, i) => {
  const total = 40 + ((i * 17) % 35);
  const aral = 8 + ((i * 7) % 15);
  return { name, aral, other: total - aral };
});

const PER_TUTOR_ROWS = Array.from({ length: 6 }, (_, i) => ({
  id: `row-${i + 1}`,
  name: `Placeholder row ${i + 1}`,
  detail: `${(30 - i * 4).toLocaleString()} placeholder · ${i + 1} placeholder`,
  value: (12.5 - i * 1.5).toFixed(1),
}));

function attendancePoints(days: number, scale: number): AttendancePoint[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.UTC(2026, 10, 1 + i));
    return {
      date: d.toISOString().slice(0, 10),
      present: Math.round(scale * (60 + ((i * 13) % 20))),
      absent: Math.round(scale * (6 + ((i * 5) % 7))),
      excused: Math.round(scale * (2 + ((i * 3) % 4))),
    };
  });
}

const ATTENDANCE = {
  week: attendancePoints(4, 1),
  month: attendancePoints(18, 1),
  schoolYear: attendancePoints(20, 4),
};

const READING_MONTHS = ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];
const READING_POINTS = READING_MONTHS.map((label, i) => ({
  label,
  tier1: 30 - i * 3,
  tier2: 25 - i,
  tier3: 18 + i * 2,
  tier4: 10 + i * 3,
}));
const READING_SERIES = [
  { key: "tier1", label: "Placeholder 1", color: "hsl(var(--chart-reading-1))" },
  { key: "tier2", label: "Placeholder 2", color: "hsl(var(--chart-reading-2))" },
  { key: "tier3", label: "Placeholder 3", color: "hsl(var(--chart-reading-3))" },
  { key: "tier4", label: "Placeholder 4", color: "hsl(var(--chart-reading-4))" },
];

const ATTENTION: AttentionItem[] = [1, 2, 3].map((n) => ({
  id: `placeholder-${n}`,
  label: `Placeholder item ${n}`,
  detail: "Placeholder detail text",
  href: "",
  badge: String(n * 3),
  tone: n === 1 ? "amber" : "muted",
}));

export function SchoolHeadNewDashboard({ quickActions }: { quickActions: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="relative z-10 grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Surface
              as="section"
              aria-labelledby="sh-new-headline"
              className="flex min-w-0 flex-col gap-4 p-4 sm:p-5"
            >
              <h2 id="sh-new-headline" className="pt-1 text-sm font-medium text-muted-foreground">
                Placeholder headline
              </h2>
              <div className="flex flex-col gap-2">
                <Figure value={1234} className="text-4xl sm:text-[2.75rem]" />
                <ChipLine fallback={NO_TREND} />
              </div>
              <div className="flex gap-3">
                <Button disabled className="min-w-28 max-w-44 flex-1 rounded-full shadow-sm">
                  Placeholder
                </Button>
                <Button disabled variant="secondary" className="min-w-28 max-w-44 flex-1 rounded-full">
                  Placeholder
                </Button>
              </div>
              <div className="glass-card rounded-xl border p-2.5 shadow-card">
                <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">Placeholder group</p>
                <div className="grid grid-cols-3 gap-2">
                  <MiniCard accent label="Placeholder A" icon={Sparkles} value={123} fallback={NO_TREND} />
                  <MiniCard label="Placeholder B" icon={UserRoundCheck} value={45} fallback={NO_TREND} />
                  <MiniCard label="Placeholder C" icon={Scale} value={6.7} decimals fallback={NO_TREND} />
                </div>
              </div>
            </Surface>

            <Surface
              as="section"
              aria-label="Placeholder rows"
              className="flex min-w-0 flex-col gap-2 p-2.5 sm:p-3"
            >
              <ComplianceRow title="Placeholder 1" icon={CircleCheck} tone="primary" value={12} total={20} fallback={NO_TREND} unit="placeholder" />
              <ComplianceRow title="Placeholder 2" icon={School} tone="success" value={15} total={20} fallback={NO_TREND} unit="placeholder" />
              <ComplianceRow title="Placeholder 3" icon={Clock} tone="warning" value={8} total={20} fallback={NO_TREND} unit="placeholder" />
              <ComplianceRow title="Placeholder 4" icon={FileWarning} tone="warning" value={4} total={20} fallback={NO_TREND} unit="placeholder" />
            </Surface>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <ChartCard title="Placeholder chart" className="min-w-0 rounded-lg">
              <StackedBarChart
                data={GRADE_BARS}
                height={264}
                series={[
                  { key: "other", label: "Placeholder", color: "hsl(222 80% 42%)" },
                  { key: "aral", label: "Placeholder", color: "hsl(var(--primary))" },
                ]}
              />
            </ChartCard>
            <ChartCard title="Placeholder list" className="min-w-0 rounded-lg" contentClassName="p-0 sm:p-2">
              <FadeScrollList
                aria-label="Placeholder list"
                tabIndex={0}
                className="flex max-h-[23rem] flex-col overflow-y-auto overscroll-contain rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {PER_TUTOR_ROWS.map((r) => (
                  <li
                    key={r.id}
                    className="flex min-w-0 shrink-0 items-center gap-3 border-b border-foreground/10 px-3 py-4 last:border-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-primary">{r.name}</p>
                      <p className="text-xs tabular-nums text-muted-foreground">{r.detail}</p>
                    </div>
                    <p className="shrink-0 whitespace-nowrap text-base font-bold tabular-nums text-foreground">
                      {r.value}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">placeholder</span>
                    </p>
                  </li>
                ))}
              </FadeScrollList>
            </ChartCard>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          {quickActions}
          <SchoolAttentionPanel
            items={ATTENTION}
            iconClassName="border-transparent bg-warning-400 text-warning-950 shadow-sm dark:border-transparent dark:bg-warning-400"
            className="xl:flex-1"
          />
        </aside>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <AttendanceTrendCard trend={ATTENDANCE} />
        <ChartCard title="Placeholder trend" className="min-w-0 rounded-lg">
          <SmoothLineChart data={READING_POINTS} series={READING_SERIES} />
        </ChartCard>
      </div>
    </div>
  );
}
