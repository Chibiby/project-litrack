import { TutorLoadList } from "@/components/dashboard/admin/tutor-load-list";
import { PrefetchLink } from "@/components/nav/prefetch-link";
import { getAdminActivitySeries } from "@/lib/dashboard/aggregates";
import { getLearnersSummary } from "@/lib/admin/management";
import {
  getAralLoadBySchool,
  getReadingLevelTrend,
  type AralLoadRow,
} from "@/lib/dashboard/admin-bento";
import { READING_TIERS } from "@/lib/dashboard/admin-bento-shape";
import type { AdminScope } from "@/lib/auth/admin-scope";
import { DIVISION_SCOPE } from "@/lib/dashboard/admin-fence";
import { DIVISION_DASHBOARD_LINKS, type AdminDashboardLinks } from "@/lib/dashboard/admin-links";
import { Button } from "@/components/ui/button";
import { ChartCard } from "@/components/dashboard/chart-card";
import { IntroFade } from "@/components/ui/intro-fade";
import { AttendanceTrendCard } from "@/components/dashboard/admin/attendance-trend-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import {
  StackedBarChart,
  SmoothLineChart,
} from "@/components/dashboard/lazy-charts";
import {
  School,
  BookOpenCheck,
  GraduationCap,
} from "lucide-react";

/**
 * The Super Admin dashboard sections that fetch on their own and stream
 * behind their own `<Suspense>`: enrollment and staffing, the two trend charts and the
 * recent-schools drill-down. The hero, stat row, attention rail and quick
 * actions live in `src/components/dashboard/admin/dashboard-body.tsx`.
 */

export async function AdminChartsSection({ scope = DIVISION_SCOPE }: { scope?: AdminScope } = {}) {
  const [activity, reading] = await Promise.all([
    getAdminActivitySeries(scope).catch((err) => {
      console.error("[AdminChartsSection] failed to load attendance:", err);
      return null;
    }),
    getReadingLevelTrend(scope).catch((err) => {
      console.error("[AdminChartsSection] failed to load reading levels:", err);
      return null;
    }),
  ]);
  const readingPoints = reading?.points ?? [];
  const hasReading = readingPoints.some((p) => p.tier1 + p.tier2 + p.tier3 + p.tier4 > 0);

  const trend = activity?.attendance ?? { week: [], month: [], schoolYear: [] };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <IntroFade stage={3}>
        <AttendanceTrendCard trend={trend} />
      </IntroFade>
      <IntroFade stage={3}>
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
      </IntroFade>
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

/**
 * Schools in the ARAL load list. Five show at once; the rest scroll inside the
 * card (owner 2026-11-29), so the card keeps its height beside the chart.
 */
const ARAL_LOAD_ROWS = 30;

/**
 * Learners by grade, and the schools carrying the most ARAL learners per
 * tutor. IP figures live on Management → IP Learners.
 */
export async function AdminLearnerMixSection({
  scope = DIVISION_SCOPE,
  links = DIVISION_DASHBOARD_LINKS,
}: { scope?: AdminScope; links?: AdminDashboardLinks } = {}) {
  const [aralLoad, summary] = await Promise.all([
    getAralLoadBySchool(ARAL_LOAD_ROWS, scope).catch((err) => {
      console.error("[AdminLearnerMixSection] failed to load ARAL load:", err);
      return [] as AralLoadRow[];
    }),
    getLearnersSummary(scope.kind === "districts" ? { districts: scope.districts } : {}).catch((err) => {
      console.error("[AdminLearnerMixSection] failed to load learners:", err);
      return null;
    }),
  ]);

  const grades = (summary?.byGrade ?? [])
    .filter((g) => g.grade !== "UNASSIGNED")
    // Full grade names, as on the teacher dashboard; the axis shortens them
    // to "K" / "G3" when the columns are narrow (ZeroAwareTick).
    .map((g) => ({ name: g.label, aral: g.aral, other: g.count - g.aral }));

  return (
    <div className="flex min-w-0 flex-col gap-4">

      {/* The chart takes two thirds, as on the teacher dashboard (owner 2026-12-07). */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <IntroFade stage={3}>
        <ChartCard
          title="Learners by grade"
          action={
            <Button asChild size="sm" variant="outline" className="rounded-full border-transparent bg-card shadow-sm hover:bg-muted lg:h-9">
              <PrefetchLink href={links.learners}>View all</PrefetchLink>
            </Button>
          }
          className="flex min-w-0 flex-col rounded-lg"
          // The chart fills the card to the bottom, as tall as the list beside it.
          contentClassName="min-h-[304px] flex-1 p-5"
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
              height="100%"
              series={[
                { key: "other", label: "Non-ARAL", color: "hsl(222 80% 42%)" },
                { key: "aral", label: "ARAL", color: "hsl(var(--primary))" },
              ]}
            />
          )}
        </ChartCard>
        </IntroFade>
        <IntroFade stage={3}>
        <ChartCard
          title="Most ARAL learners per tutor"
          action={
            <Button asChild size="sm" variant="outline" className="rounded-full border-transparent bg-card shadow-sm hover:bg-muted lg:h-9">
              <PrefetchLink href={links.aralTutors}>Tutors</PrefetchLink>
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
            <TutorLoadList rows={aralLoad} />
          )}
        </ChartCard>
        </IntroFade>
      </div>
    </div>
  );
}
