import { PrefetchLink } from "@/components/nav/prefetch-link";
import { getAdminActivitySeries } from "@/lib/dashboard/aggregates";
import { getLearnersSummary } from "@/lib/admin/management";
import {
  getAralLoadBySchool,
  getReadingLevelTrend,
  type AralLoadRow,
} from "@/lib/dashboard/admin-bento";
import { READING_TIERS } from "@/lib/dashboard/admin-bento-shape";
import { cn } from "@/lib/utils";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
import { Button } from "@/components/ui/button";
import { ChartCard } from "@/components/dashboard/chart-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import {
  StackedBarChart,
  SmoothLineChart,
} from "@/components/dashboard/lazy-charts";
import {
  School,
  CalendarCheck,
  BookOpenCheck,
  GraduationCap,
} from "lucide-react";

/**
 * The Super Admin dashboard sections that fetch on their own and stream
 * behind their own `<Suspense>`: enrollment and staffing, the two trend charts and the
 * recent-schools drill-down. The hero, stat row, attention rail and quick
 * actions live in `src/components/dashboard/admin/dashboard-body.tsx`.
 */

export async function AdminChartsSection() {
  const [activity, reading] = await Promise.all([
    getAdminActivitySeries().catch((err) => {
      console.error("[AdminChartsSection] failed to load attendance:", err);
      return null;
    }),
    getReadingLevelTrend().catch((err) => {
      console.error("[AdminChartsSection] failed to load reading levels:", err);
      return null;
    }),
  ]);
  const readingPoints = reading?.points ?? [];
  const hasReading = readingPoints.some((p) => p.tier1 + p.tier2 + p.tier3 + p.tier4 > 0);

  const days = activity?.attendanceByStatus ?? [];
  const hasActivity = days.some((d) => d.present + d.absent + d.excused > 0);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ChartCard
        title="Attendance recorded (last 30 days, Mon–Thu)"
        className="min-w-0 rounded-lg"
      >
        {!hasActivity ? (
          <EmptyState
            title="No attendance this month"
            description="The trend appears once teachers record attendance."
            icon={CalendarCheck}
          />
        ) : (
          <SmoothLineChart
            data={days.map(({ date, ...counts }) => ({ label: date, ...counts }))}
            series={[
              { key: "present", label: "Present", color: "hsl(var(--primary))" },
              { key: "absent", label: "Absent", color: "hsl(222 80% 42%)" },
              { key: "excused", label: "Excused", color: "hsl(199 89% 60%)" },
            ]}
          />
        )}
      </ChartCard>
      <ChartCard
        title={`Reading levels by month${reading?.schoolYearLabel ? ` (S.Y. ${reading.schoolYearLabel})` : ""}`}
        className="min-w-0 rounded-lg"
      >
        {!hasReading ? (
          <EmptyState
            title="No reading levels this school year"
            description="The trend appears once teachers record monthly reading levels."
            icon={BookOpenCheck}
          />
        ) : (
          <SmoothLineChart
            data={readingPoints.map(({ month, ...tiers }) => ({ label: monthLabel(month), ...tiers }))}
            series={READING_TIERS.map((t, i) => ({ key: t.key, label: t.label, color: READING_TIER_COLORS[i] }))}
          />
        )}
      </ChartCard>
    </div>
  );
}

/** Lowest rung darkest, highest rung lightest: four shades of blue (globals.css, light and dark). */
const READING_TIER_COLORS = [
  "hsl(var(--chart-reading-1))",
  "hsl(var(--chart-reading-2))",
  "hsl(var(--chart-reading-3))",
  "hsl(var(--chart-reading-4))",
] as const;

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-06" → "Jun 2026". */
function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  return `${MONTH_SHORT[Number(m) - 1] ?? m} ${y}`;
}

/** Axis label: "Grade 3" → "G3", "Kinder" → "K". Local: the charts module is client-only. */
function shortGradeLabel(label: string): string {
  if (label === "Kinder") return "K";
  const m = /^Grade (\d+)$/.exec(label);
  return m ? `G${m[1]}` : label;
}

/** Rank 1 is solid blue; each lower rank is one even step lighter (darker in dark mode). */
const RANK_TONES = [
  { pill: "bg-blue-600 text-white dark:bg-blue-600", meta: "text-white/80" },
  { pill: "bg-blue-500 text-white dark:bg-blue-700", meta: "text-white/80" },
  { pill: "bg-blue-400 text-blue-950 dark:bg-blue-800 dark:text-white", meta: "text-blue-950/75 dark:text-white/75" },
  { pill: "bg-blue-300 text-blue-950 dark:bg-blue-900 dark:text-white", meta: "text-blue-950/75 dark:text-white/70" },
  { pill: "bg-blue-200 text-blue-950 dark:bg-blue-950 dark:text-white", meta: "text-blue-950/70 dark:text-white/65" },
] as const;

/**
 * Learners by grade, and the schools carrying the most ARAL learners per
 * tutor. IP figures live on Management → IP Learners.
 */
export async function AdminLearnerMixSection() {
  const [aralLoad, summary] = await Promise.all([
    getAralLoadBySchool(5).catch((err) => {
      console.error("[AdminLearnerMixSection] failed to load ARAL load:", err);
      return [] as AralLoadRow[];
    }),
    getLearnersSummary().catch((err) => {
      console.error("[AdminLearnerMixSection] failed to load learners:", err);
      return null;
    }),
  ]);

  const grades = (summary?.byGrade ?? [])
    .filter((g) => g.grade !== "UNASSIGNED")
    .map((g) => ({ name: shortGradeLabel(g.label), aral: g.aral, other: g.count - g.aral }));

  return (
    <div className="flex min-w-0 flex-col gap-4">

      {/* One-up at xl, where the attention rail narrows this column; two-up
          again at 2xl once it is wide enough for a table beside a chart. */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <ChartCard
          title="Learners by grade"
          action={
            <Button asChild size="sm" variant="outline" className="rounded-full border-transparent bg-card shadow-sm hover:bg-muted lg:h-9">
              <PrefetchLink href={ADMIN_ROUTES.learners}>View all</PrefetchLink>
            </Button>
          }
          className="min-w-0 rounded-lg"
        >
          {grades.length === 0 ? (
            <EmptyState
              title="No learners yet"
              description="Appears once schools add learners."
              icon={GraduationCap}
            />
          ) : (
            <StackedBarChart
              data={grades}
              height={264}
              series={[
                { key: "other", label: "Non-ARAL", color: "hsl(222 80% 42%)" },
                { key: "aral", label: "ARAL", color: "hsl(var(--primary))" },
              ]}
            />
          )}
        </ChartCard>
        <ChartCard
          title="Most ARAL learners per tutor"
          action={
            <Button asChild size="sm" variant="outline" className="rounded-full border-transparent bg-card shadow-sm hover:bg-muted lg:h-9">
              <PrefetchLink href={ADMIN_ROUTES.aralTeachers}>Tutors</PrefetchLink>
            </Button>
          }
          className="min-w-0 rounded-lg"
          contentClassName="p-0 sm:p-2"
        >
          {aralLoad.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="No data yet"
                description="Appears once ARAL learners are assigned to approved tutors."
                icon={School}
              />
            </div>
          ) : (
            <ol aria-label="Most ARAL learners per tutor" className="flex flex-col gap-2 p-3 sm:p-2">
              {aralLoad.map((s, i) => {
                const tone = RANK_TONES[Math.min(i, RANK_TONES.length - 1)];
                return (
                  <li
                    key={s.schoolId}
                    className={cn(
                      "flex min-w-0 items-center gap-3 rounded-xl px-4 py-2.5",
                      tone.pill
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold" title={s.name}>
                        {s.name}
                      </p>
                      <p className={cn("text-xs tabular-nums", tone.meta)}>
                        {s.learners.toLocaleString()} ARAL learners · {s.tutors.toLocaleString()}{" "}
                        {s.tutors === 1 ? "tutor" : "tutors"}
                      </p>
                    </div>
                    <p className="shrink-0 whitespace-nowrap text-base font-bold tabular-nums">
                      {s.perTutor.toFixed(1)}
                      <span className={cn("ml-1 text-xs font-normal", tone.meta)}>per tutor</span>
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
