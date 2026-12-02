import {
  BookOpen,
  CalendarCheck,
  CircleCheck,
  ClipboardList,
  FileText,
  Settings2,
  Sparkles,
  UserPlus,
  UserRound,
} from "lucide-react";
import { Surface } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { IntroFade } from "@/components/ui/intro-fade";
import { PrefetchLink } from "@/components/nav/prefetch-link";
import { ChartCard } from "@/components/dashboard/chart-card";
import { AttendanceTrendCard } from "@/components/dashboard/admin/attendance-trend-card";
import { FadeScrollList } from "@/components/dashboard/admin/fade-scroll-list";
import { QuickActionsCard } from "@/components/dashboard/admin/quick-actions-panel";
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
import { READING_TIERS, type GrowthChip } from "@/lib/dashboard/admin-bento-shape";
import type { AttendanceTrend } from "@/lib/dashboard/attendance-trend";
import type { AttentionItem } from "@/lib/dashboard/school-head-overview";

/**
 * The teacher dashboard in the admin and School Head layout (owner
 * 2026-12-03). Every figure here is PLACEHOLDER data for now: the owner asked
 * for the layout first, with placeholder text and numbers. Swap each
 * `SAMPLE_*` constant for the teacher's real figures when they are wired.
 */

export type TeacherNewDashboardHrefs = {
  learners: string;
  aralRoster: string;
  attendance: string;
  reading: string;
  profiling: string;
  reports: string;
};

const up = (amount: string): GrowthChip => ({ direction: "up", amount, tone: "good" });
const down = (amount: string, tone: GrowthChip["tone"] = "bad"): GrowthChip => ({
  direction: "down",
  amount,
  tone,
});

const SAMPLE = {
  learners: 38,
  aralLearners: 12,
  pendingProfiles: 4,
  readingDue: 6,
  attendanceTaken: 28,
  readingRecorded: 24,
  profilesDone: 8,
  reportsDone: 1,
  reportsTotal: 3,
  chips: {
    learners: up("5.6%"),
    aralLearners: up("9.1%"),
    pendingProfiles: down("2", "good"),
    readingDue: up("3"),
    attendance: up("12.5%"),
    reading: down("4"),
    profiles: up("2"),
    reports: { direction: "flat", amount: "0", tone: "neutral" } as GrowthChip,
  },
};

const SAMPLE_GRADES = [
  { name: "Grade 4", aral: 5, other: 14 },
  { name: "Grade 5", aral: 7, other: 12 },
];

const SAMPLE_FOLLOW_UP = [
  { id: "1", name: "Sample Learner 1", note: "Absent 3 days this week" },
  { id: "2", name: "Sample Learner 2", note: "Reading level not recorded" },
  { id: "3", name: "Sample Learner 3", note: "No ARAL profile yet" },
  { id: "4", name: "Sample Learner 4", note: "Absent 2 days this week" },
  { id: "5", name: "Sample Learner 5", note: "Reading level not recorded" },
];

const SAMPLE_ATTENDANCE: AttendanceTrend = {
  week: ["Mon", "Tue", "Wed", "Thu"].map((date, i) => ({
    date,
    present: [30, 32, 29, 33][i],
    absent: [6, 4, 7, 3][i],
    excused: [2, 2, 2, 2][i],
  })),
  month: ["Nov 4", "Nov 11", "Nov 18", "Nov 25", "Dec 2"].map((date, i) => ({
    date,
    present: [118, 122, 115, 126, 124][i],
    absent: [24, 20, 28, 18, 19][i],
    excused: [10, 10, 9, 8, 9][i],
  })),
  schoolYear: ["Aug", "Sep", "Oct", "Nov", "Dec"].map((date, i) => ({
    date,
    present: [480, 510, 495, 520, 124][i],
    absent: [90, 80, 85, 70, 19][i],
    excused: [30, 35, 32, 28, 9][i],
  })),
};

const SAMPLE_READING = [
  { label: "Sep 2026", tier1: 6, tier2: 10, tier3: 14, tier4: 8 },
  { label: "Oct 2026", tier1: 5, tier2: 9, tier3: 15, tier4: 9 },
  { label: "Nov 2026", tier1: 4, tier2: 8, tier3: 15, tier4: 11 },
  { label: "Dec 2026", tier1: 3, tier2: 7, tier3: 16, tier4: 12 },
];

const READING_TIER_COLORS = [
  "hsl(var(--chart-reading-1))",
  "hsl(var(--chart-reading-2))",
  "hsl(var(--chart-reading-3))",
  "hsl(var(--chart-reading-4))",
] as const;

const pillButton =
  "rounded-full border-transparent bg-card shadow-sm hover:bg-muted lg:h-9";

function sampleAttention(hrefs: TeacherNewDashboardHrefs): AttentionItem[] {
  return [
    {
      id: "attendance",
      label: "Take this week's attendance",
      detail: "Thursday is not recorded yet",
      href: hrefs.attendance,
      badge: "1 day",
      tone: "amber",
    },
    {
      id: "reading",
      label: "Record reading levels",
      detail: "Learners without a December reading level",
      href: hrefs.reading,
      badge: `${SAMPLE.readingDue} left`,
      tone: "amber",
    },
    {
      id: "profiling",
      label: "Finish ARAL profiles",
      detail: "ARAL learners without a profile",
      href: hrefs.profiling,
      badge: `${SAMPLE.pendingProfiles} left`,
      tone: "primary",
    },
    {
      id: "bosy",
      label: "BOSY report submitted",
      detail: "Sent to your School Head",
      href: hrefs.reports,
      badge: null,
      tone: "muted",
      done: true,
    },
  ];
}

export function TeacherNewDashboard({
  schoolYearLabel,
  hrefs,
}: {
  schoolYearLabel: string | null;
  hrefs: TeacherNewDashboardHrefs;
}) {
  const noChip = "No trend yet";
  const quickActions = [
    { id: "attendance", label: "Take attendance", icon: CalendarCheck, href: hrefs.attendance },
    { id: "reading", label: "Record reading levels", icon: BookOpen, href: hrefs.reading },
    { id: "add-learner", label: "Add a learner", icon: UserPlus, href: hrefs.learners },
    { id: "reports", label: "Open reports", icon: FileText, href: hrefs.reports },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="relative z-10 grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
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
                  <Figure value={SAMPLE.learners} className="text-4xl sm:text-[2.75rem]" />
                  <ChipLine chip={SAMPLE.chips.learners} fallback={noChip} />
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
                  <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">ARAL</p>
                  <div className="grid grid-cols-3 gap-2">
                    <MiniCard
                      accent
                      label="ARAL learners"
                      icon={Sparkles}
                      value={SAMPLE.aralLearners}
                      chip={SAMPLE.chips.aralLearners}
                      fallback={noChip}
                    />
                    <MiniCard
                      label="Pending profiles"
                      icon={UserRound}
                      value={SAMPLE.pendingProfiles}
                      chip={SAMPLE.chips.pendingProfiles}
                      fallback={noChip}
                    />
                    <MiniCard
                      label="Reading levels due"
                      icon={BookOpen}
                      value={SAMPLE.readingDue}
                      chip={SAMPLE.chips.readingDue}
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
                value={SAMPLE.attendanceTaken}
                total={SAMPLE.learners}
                chip={SAMPLE.chips.attendance}
                fallback={noChip}
                unit="learners"
                href={hrefs.attendance}
              />
              <ComplianceRow
                title="Reading levels this month"
                icon={BookOpen}
                tone="success"
                value={SAMPLE.readingRecorded}
                total={SAMPLE.learners}
                chip={SAMPLE.chips.reading}
                fallback={noChip}
                unit="learners"
                href={hrefs.reading}
              />
              <ComplianceRow
                title="ARAL profiles done"
                icon={CircleCheck}
                tone="success"
                value={SAMPLE.profilesDone}
                total={SAMPLE.aralLearners}
                chip={SAMPLE.chips.profiles}
                fallback={noChip}
                unit="ARAL learners"
                href={hrefs.profiling}
              />
              <ComplianceRow
                title="Reports submitted"
                icon={ClipboardList}
                tone="warning"
                value={SAMPLE.reportsDone}
                total={SAMPLE.reportsTotal}
                chip={SAMPLE.chips.reports}
                fallback={noChip}
                unit="reports"
                href={hrefs.reports}
              />
            </ProgressChart>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <ChartCard
              title="Learners by grade"
              action={
                <Button asChild size="sm" variant="outline" className={pillButton}>
                  <PrefetchLink href={hrefs.learners}>View all</PrefetchLink>
                </Button>
              }
              className="min-w-0 rounded-lg"
            >
              <StackedBarChart
                data={SAMPLE_GRADES}
                height={264}
                series={[
                  { key: "other", label: "Non-ARAL", color: "hsl(222 80% 42%)" },
                  { key: "aral", label: "ARAL", color: "hsl(var(--primary))" },
                ]}
              />
            </ChartCard>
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
              <FadeScrollList
                aria-label="Learners to follow up"
                tabIndex={0}
                className="flex max-h-[23rem] flex-col overflow-y-auto overscroll-contain rounded-lg px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {SAMPLE_FOLLOW_UP.map((l) => (
                  <li
                    key={l.id}
                    className="flex min-w-0 shrink-0 flex-col gap-0.5 border-b border-foreground/10 px-3 py-4 last:border-0"
                  >
                    <p className="truncate text-sm font-semibold text-primary" title={l.name}>
                      {l.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{l.note}</p>
                  </li>
                ))}
              </FadeScrollList>
            </ChartCard>
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <IntroFade stage={3}>
            <QuickActionsCard actions={quickActions} />
          </IntroFade>
          <IntroFade stage={3}>
            <SchoolAttentionPanel
              items={sampleAttention(hrefs)}
              iconClassName="border-transparent bg-warning-400 text-warning-950 shadow-sm dark:border-transparent dark:bg-warning-400"
              className="xl:flex-1"
              fillColumn
            />
          </IntroFade>
        </aside>
      </div>

      <div className="flex min-w-0 flex-col gap-4">
        <AttendanceTrendCard trend={SAMPLE_ATTENDANCE} />
        <ChartCard
          title={`Reading levels by month${schoolYearLabel ? ` (S.Y. ${schoolYearLabel})` : ""}`}
          className="min-w-0 rounded-lg"
        >
          <SmoothLineChart
            data={SAMPLE_READING}
            series={READING_TIERS.map((t, i) => ({
              key: t.key,
              label: t.label,
              color: READING_TIER_COLORS[i],
            }))}
          />
        </ChartCard>
      </div>
    </div>
  );
}
