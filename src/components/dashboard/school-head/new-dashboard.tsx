import {
  BookOpenCheck,
  CircleCheck,
  FileWarning,
  GraduationCap,
  Scale,
  Settings2,
  Sparkles,
  UserRoundCheck,
  Users,
  UserX,
} from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { IntroFade } from "@/components/ui/intro-fade";
import { PrefetchLink } from "@/components/nav/prefetch-link";
import { ChartCard } from "@/components/dashboard/chart-card";
import { EmptyState } from "@/components/dashboard/empty-state";
import { AttendanceTrendCard } from "@/components/dashboard/admin/attendance-trend-card";
import { FadeScrollList } from "@/components/dashboard/admin/fade-scroll-list";
import {
  ChipLine,
  ProgressChart,
  ComplianceRow,
  Figure,
  MiniCard,
} from "@/components/dashboard/admin/bento-stats";
import {
  StackedBarChart,
  SmoothLineChart,
} from "@/components/dashboard/lazy-charts";
import { READING_TIERS } from "@/lib/dashboard/admin-bento-shape";
import type { SchoolHeadBento } from "@/lib/dashboard/school-head-bento";
import type { MonitoringCounts } from "@/lib/monitoring/counts";
import type { SchoolTrendChips } from "@/lib/dashboard/school-trend";
import type { AttentionItem } from "@/lib/dashboard/school-head-overview";
import { SchoolAttentionPanel } from "./attention-panel";

/**
 * The School Head dashboard, in the Super Admin dashboard's layout (owner
 * 2026-12-01): the same figures for this school only, and teachers where the
 * division view lists schools.
 */

export type SchoolHeadNewDashboardHrefs = {
  learners: string;
  aral: string;
  aralTeachers: string;
  teachers: string;
  nonCompliance: string;
  aralMonitoring: string;
  discrepancies: string;
};

const READING_TIER_COLORS = [
  "hsl(var(--chart-reading-1))",
  "hsl(var(--chart-reading-2))",
  "hsl(var(--chart-reading-3))",
  "hsl(var(--chart-reading-4))",
] as const;

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2026-06" → "Jun 2026". */
function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  return `${MONTH_SHORT[Number(m) - 1] ?? m} ${y}`;
}

const pillButton =
  "rounded-full border-transparent bg-card shadow-sm hover:bg-muted lg:h-9";

export function SchoolHeadNewDashboard({
  bento,
  monitoring,
  trend,
  attention,
  hrefs,
}: {
  /** Null when the figures failed to load; the layout still renders with dashes. */
  bento: SchoolHeadBento | null;
  monitoring: MonitoringCounts | null;
  /** "Since last week" chips; empty until the school has a week-old snapshot. */
  trend: SchoolTrendChips;
  attention: AttentionItem[];
  hrefs: SchoolHeadNewDashboardHrefs;
}) {
  const hasReading = (bento?.reading ?? []).some(
    (p) => p.tier1 + p.tier2 + p.tier3 + p.tier4 > 0,
  );
  // What a figure without a chip says, as on the division dashboard.
  const noChip = "No trend yet";
  const yearCaption = bento?.schoolYear
    ? `S.Y. ${bento.schoolYear}`
    : "No active school year";

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Same layout as the teacher dashboard (owner 2026-12-07): the top row
          splits evenly, the row below gives its chart two thirds, and below
          xl the attention list sits between the two rows. */}
      <div className="relative z-10 grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2 xl:col-start-1 xl:row-start-1">
            <IntroFade stage={1}>
            <Surface
              as="section"
              aria-labelledby="sh-enrolled"
              className="flex min-w-0 flex-col gap-4 p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <h2
                  id="sh-enrolled"
                  className="pt-1 text-base font-semibold tracking-tight"
                >
                  Enrolled learners
                </h2>
                <span className="shrink-0 rounded-full bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
                  {yearCaption}
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <Figure
                  value={bento?.enrolledLearners ?? null}
                  className="text-4xl sm:text-[2.75rem]"
                />
                <ChipLine chip={trend.enrolledLearners} fallback={noChip} />
              </div>
              <div className="flex gap-3">
                <Button
                  asChild
                  className="min-w-28 max-w-44 flex-1 rounded-full shadow-sm"
                >
                  <PrefetchLink href={hrefs.learners}>
                    <Settings2 aria-hidden />
                    Manage
                  </PrefetchLink>
                </Button>
                {/* The "View all" pill (owner 2026-12-01). */}
                <Button
                  asChild
                  variant="outline"
                  className="min-w-28 max-w-44 flex-1 rounded-full border-transparent bg-card shadow-sm hover:bg-muted"
                >
                  <PrefetchLink href={hrefs.aral}>
                    <Sparkles aria-hidden />
                    ARAL
                  </PrefetchLink>
                </Button>
              </div>
              <div className="glass-card rounded-xl border p-2.5 shadow-card">
                <p className="px-1 pb-3.5 text-xs font-medium text-muted-foreground">
                  ARAL
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <MiniCard
                    accent
                    label="ARAL learners"
                    icon={Sparkles}
                    value={bento?.aralLearners ?? null}
                    chip={trend.aralLearners}
                    fallback={noChip}
                  />
                  <MiniCard
                    label="ARAL tutors"
                    icon={UserRoundCheck}
                    value={bento?.aralTutors ?? null}
                    chip={trend.aralTutors}
                    fallback={noChip}
                  />
                  <MiniCard
                    label="Learners per tutor"
                    icon={Scale}
                    value={bento?.learnersPerTutor ?? null}
                    decimals
                    chip={trend.learnersPerTutor}
                    fallback={noChip}
                  />
                </div>
              </div>
            </Surface>
            </IntroFade>

            {/* Each row fades in on its own (ComplianceRow's IntroFade), so
                the card's frame and title stay on screen. */}
            <ProgressChart label="Teacher compliance">
              <ComplianceRow
                title="Teachers compliance"
                icon={CircleCheck}
                tone="primary"
                value={
                  monitoring
                    ? monitoring.teachers - monitoring.teachersWithPending
                    : null
                }
                total={monitoring?.teachers ?? null}
                chip={trend.compliantTeachers}
                fallback={noChip}
                unit="teachers"
                href={hrefs.nonCompliance}
              />
              <ComplianceRow
                title="Active teachers"
                icon={Users}
                tone="success"
                value={bento?.teachers.signedIn30d ?? null}
                total={bento?.teachers.active ?? null}
                chip={trend.activeTeachers}
                fallback={noChip}
                unit="teachers"
                href={hrefs.teachers}
              />
              <ComplianceRow
                title="Tutors behind"
                icon={UserX}
                tone="warning"
                value={monitoring?.aralTeachersWithPending ?? null}
                total={monitoring?.aralTeachers ?? null}
                chip={trend.tutorsBehind}
                fallback={noChip}
                unit="ARAL tutors"
                href={hrefs.aralMonitoring}
              />
              <ComplianceRow
                title="Discrepancies"
                icon={FileWarning}
                tone="warning"
                value={monitoring?.discrepancyTotal ?? null}
                total={null}
                chip={trend.discrepancies}
                fallback={noChip}
                unit="issues"
                href={hrefs.discrepancies}
              />
            </ProgressChart>
          </div>

        <aside className="flex min-w-0 flex-col gap-4 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          <IntroFade stage={3}>
            <SchoolAttentionPanel
              items={attention}
              iconClassName="border-transparent bg-warning-400 text-warning-950 shadow-sm dark:border-transparent dark:bg-warning-400"
              className="xl:flex-1"
              fillColumn
            />
          </IntroFade>
        </aside>

          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:col-start-1 xl:row-start-2">
            <IntroFade stage={3}>
            <ChartCard
              title="Learners by grade"
              action={
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className={pillButton}
                >
                  <PrefetchLink href={hrefs.learners}>View all</PrefetchLink>
                </Button>
              }
              className="flex min-w-0 flex-col rounded-lg"
              // The chart fills the card to the bottom, as tall as the list beside it.
              contentClassName="min-h-[304px] flex-1 p-5"
            >
              {!bento || bento.grades.length === 0 ? (
                <EmptyState
                  title="No learners yet"
                  description="Appears once learners are enrolled this school year."
                  icon={GraduationCap}
                />
              ) : (
                <StackedBarChart
                  data={bento.grades}
                  height="100%"
                  series={[
                    {
                      key: "other",
                      label: "Non-ARAL",
                      color: "hsl(222 80% 42%)",
                    },
                    {
                      key: "aral",
                      label: "ARAL",
                      color: "hsl(var(--primary))",
                    },
                  ]}
                />
              )}
            </ChartCard>
            </IntroFade>
            <IntroFade stage={3}>
            <ChartCard
              title="ARAL learners per tutor"
              action={
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className={pillButton}
                >
                  <PrefetchLink href={hrefs.aralTeachers}>Tutors</PrefetchLink>
                </Button>
              }
              className="min-w-0 rounded-lg"
              contentClassName="p-0 sm:p-2"
            >
              {!bento || bento.tutorLoad.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No tutors yet"
                    description="Appears once ARAL learners are assigned to approved tutors."
                    icon={Users}
                  />
                </div>
              ) : (
                <FadeScrollList
                  aria-label="ARAL learners per tutor"
                  tabIndex={0}
                  className="flex max-h-[23rem] flex-col overflow-y-auto rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {bento.tutorLoad.map((t) => (
                    <li
                      key={t.teacherId}
                      className="flex min-w-0 shrink-0 items-center gap-3 border-b border-foreground/10 px-3 py-4 last:border-0"
                    >
                      <p
                        className="min-w-0 flex-1 truncate text-sm font-semibold text-primary"
                        title={t.name}
                      >
                        {t.name}
                      </p>
                      <p className="shrink-0 whitespace-nowrap text-base font-bold tabular-nums text-foreground">
                        {t.learners.toLocaleString()}
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          {t.learners === 1 ? "learner" : "learners"}
                        </span>
                      </p>
                    </li>
                  ))}
                </FadeScrollList>
              )}
            </ChartCard>
            </IntroFade>
          </div>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <IntroFade stage={3}>
        <AttendanceTrendCard
          trend={bento?.attendance ?? { week: [], month: [], schoolYear: [] }}
        />
        </IntroFade>
        <IntroFade stage={3}>
        <ChartCard
          title={`Reading levels by month${bento?.schoolYear ? ` (S.Y. ${bento.schoolYear})` : ""}`}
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
              data={bento!.reading.map(({ month, ...tiers }) => ({
                label: monthLabel(month),
                ...tiers,
              }))}
              series={READING_TIERS.map((t, i) => ({
                key: t.key,
                label: t.label,
                color: READING_TIER_COLORS[i],
              }))}
            />
          )}
        </ChartCard>
        </IntroFade>
      </div>
    </div>
  );
}
