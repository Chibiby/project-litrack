import {
  BookOpen,
  BookOpenCheck,
  GraduationCap,
  Users,
  CalendarCheck,
  CircleCheck,
  ClipboardList,
  Settings2,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { IntroFade } from "@/components/ui/intro-fade";
import { PrefetchLink } from "@/components/nav/prefetch-link";
import { ChartCard } from "@/components/dashboard/chart-card";
import { AttendanceTrendCard } from "@/components/dashboard/admin/attendance-trend-card";
import { FadeScrollList } from "@/components/dashboard/admin/fade-scroll-list";
import {
  ChipLine,
  ComplianceRow,
  Figure,
  MiniCard,
  ProgressChart,
} from "@/components/dashboard/admin/bento-stats";
import {
  SmoothLineChart,
  StackedBarChart,
} from "@/components/dashboard/lazy-charts";
import { SchoolAttentionPanel } from "@/components/dashboard/school-head/attention-panel";
import { READING_TIERS } from "@/lib/dashboard/admin-bento-shape";
import type { TeacherBento } from "@/lib/dashboard/teacher-bento";
import type { TeacherTrendChips } from "@/lib/dashboard/teacher-trend-shape";
import { learnerHref } from "./hrefs";
import type { AttentionItem } from "@/lib/dashboard/school-head-overview";
import { EmptyState } from "@/components/dashboard/empty-state";

/**
 * The teacher dashboard in the admin and School Head layout (owner
 * 2026-12-03): the teacher's own figures, "since last week" chips from
 * `TeacherDailySnapshot`, and the task list the School Head's monitor reads.
 */

export type TeacherNewDashboardHrefs = {
  learners: string;
  aralRoster: string;
  attendance: string;
  reading: string;
  profiling: string;
  reports: string;
};

export type TeacherDashboardFigures = {
  learners: number;
  aralLearners: number;
  pendingProfiles: number;
  readingDue: number;
  attendanceMarked: number;
  readingRecorded: number;
  profilesDone: number;
  /** ARAL learners whose profile the teacher fills in (ARAL tutor scope). */
  profilesTotal: number;
  /** Null when the task facts could not be read. */
  tasksDone: number | null;
  tasksTotal: number | null;
};

const READING_TIER_COLORS = [
  "hsl(var(--chart-reading-1))",
  "hsl(var(--chart-reading-2))",
  "hsl(var(--chart-reading-3))",
  "hsl(var(--chart-reading-4))",
] as const;

const MONTH_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

/** "2026-06" → "Jun 2026". */
function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  return `${MONTH_SHORT[Number(m) - 1] ?? m} ${y}`;
}

const pillButton =
  "rounded-full border-transparent bg-card shadow-sm hover:bg-muted lg:h-9";

export function TeacherNewDashboard({
  schoolYearLabel,
  figures: f,
  bento,
  trend,
  attention,
  hrefs,
}: {
  schoolYearLabel: string | null;
  figures: TeacherDashboardFigures | null;
  /** Null when the chart and list figures failed to load; those cards show their empty state. */
  bento: TeacherBento | null;
  /** "Since last week" chips; empty until the teacher has a week-old snapshot. */
  trend: TeacherTrendChips;
  attention: AttentionItem[];
  hrefs: TeacherNewDashboardHrefs;
}) {
  const noChip = "No trend yet";
  const hasReading = (bento?.reading ?? []).some(
    (p) => p.tier1 + p.tier2 + p.tier3 + p.tier4 > 0,
  );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Owner 2026-12-07: My learners and Progress chart split the row about
          evenly; the row below gives Learners by grade two thirds. Below xl the
          attention list sits between the two rows; from xl it is the right rail. */}
      <div className="relative z-10 grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid min-w-0 gap-4 lg:grid-cols-2 xl:col-start-1 xl:row-start-1">
            <IntroFade stage={1}>
              <Surface
                as="section"
                aria-labelledby="teacher-learners"
                className="flex min-w-0 flex-col gap-4 p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2
                    id="teacher-learners"
                    className="pt-1 text-base font-semibold tracking-tight"
                  >
                    My learners
                  </h2>
                  <span className="shrink-0 rounded-full bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-sm">
                    {schoolYearLabel ? `S.Y. ${schoolYearLabel}` : "No active school year"}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  <Figure value={f?.learners ?? null} className="text-4xl sm:text-[2.75rem]" />
                  <ChipLine chip={trend.learners} fallback={noChip} />
                </div>
                <div className="flex gap-3">
                  <Button asChild className="min-w-28 max-w-44 flex-1 rounded-full shadow-sm">
                    <PrefetchLink href={hrefs.learners}>
                      <Settings2 aria-hidden />
                      Manage
                    </PrefetchLink>
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="min-w-28 max-w-44 flex-1 rounded-full border-transparent bg-card shadow-sm hover:bg-muted"
                  >
                    <PrefetchLink href={hrefs.aralRoster}>
                      <Sparkles aria-hidden />
                      ARAL
                    </PrefetchLink>
                  </Button>
                </div>
                <div className="glass-card rounded-xl border p-2.5 shadow-card">
                  <p className="px-1 pb-3.5 text-xs font-medium text-muted-foreground">ARAL</p>
                  <div className="grid grid-cols-3 gap-2">
                    <MiniCard
                      accent
                      label="ARAL learners"
                      icon={Sparkles}
                      value={f?.aralLearners ?? null}
                      chip={trend.aralLearners}
                      fallback={noChip}
                    />
                    <MiniCard
                      label="Pending profiles"
                      icon={UserRound}
                      value={f?.pendingProfiles ?? null}
                      chip={trend.pendingProfiles}
                      fallback={noChip}
                    />
                    <MiniCard
                      label="Reading levels due"
                      icon={BookOpen}
                      value={f?.readingDue ?? null}
                      chip={trend.readingDue}
                      fallback={noChip}
                    />
                  </div>
                </div>
              </Surface>
            </IntroFade>

            <ProgressChart label="Your progress">
              <ComplianceRow
                title="Attendance this week"
                icon={CalendarCheck}
                tone="primary"
                value={f?.attendanceMarked ?? null}
                total={f?.aralLearners ?? null}
                chip={trend.attendanceMarked}
                fallback={noChip}
                unit="learners"
                href={hrefs.attendance}
              />
              <ComplianceRow
                title="Reading levels this month"
                icon={BookOpen}
                tone="success"
                value={f?.readingRecorded ?? null}
                total={f?.aralLearners ?? null}
                chip={trend.readingRecorded}
                fallback={noChip}
                unit="learners"
                href={hrefs.reading}
              />
              <ComplianceRow
                title="ARAL profiles done"
                icon={CircleCheck}
                tone="success"
                value={f?.profilesDone ?? null}
                total={f?.profilesTotal ?? null}
                chip={trend.profilesDone}
                fallback={noChip}
                unit="ARAL learners"
                href={hrefs.profiling}
              />
              <ComplianceRow
                title="Tasks done"
                icon={ClipboardList}
                tone="warning"
                value={f?.tasksDone ?? null}
                total={f?.tasksTotal ?? null}
                chip={trend.tasksDone}
                fallback={noChip}
                unit="tasks"
                href={hrefs.reports}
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
                <Button asChild size="sm" variant="outline" className={pillButton}>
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
                  description="Your learners appear here by grade once they are on your roster."
                  icon={GraduationCap}
                />
              ) : (
                <StackedBarChart
                  data={bento.grades}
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
              title="Learners to follow up"
              action={
                <Button asChild size="sm" variant="outline" className={pillButton}>
                  <PrefetchLink href={hrefs.learners}>Learners</PrefetchLink>
                </Button>
              }
              className="min-w-0 rounded-lg"
              contentClassName="p-0 sm:p-2"
            >
              {!bento || bento.followUp.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    title="No one to follow up"
                    description="ARAL learners absent two or more days this week, or missing a reading level or profile, appear here."
                    icon={Users}
                  />
                </div>
              ) : (
              <FadeScrollList
                aria-label="Learners to follow up"
                tabIndex={0}
                className="flex max-h-[23rem] flex-col overflow-y-auto rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {bento.followUp.map((l) => (
                  <li
                    key={l.id}
                    className="shrink-0 border-b border-foreground/10 last:border-0"
                  >
                    <PrefetchLink
                      href={learnerHref(l.gradeLevelId, l.id)}
                      className="flex min-w-0 flex-col gap-0.5 rounded-md px-3 py-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="truncate text-sm font-semibold text-primary" title={l.name}>
                        {l.name}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{l.note}</span>
                    </PrefetchLink>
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
          title={`Reading levels by month${schoolYearLabel ? ` (S.Y. ${schoolYearLabel})` : ""}`}
          className="min-w-0 rounded-lg"
        >
          {!hasReading ? (
            <EmptyState
              title="No reading levels this school year"
              description="The trend appears once you record monthly reading levels."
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
