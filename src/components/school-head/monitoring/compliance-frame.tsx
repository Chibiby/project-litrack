import { BadgeCheck, ClipboardCheck, FileWarning, ListTodo, Sparkles } from "lucide-react";
import { PhoneFold } from "@/components/ui/phone-fold";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { getMonitoringCounts } from "@/lib/monitoring/load";
import { getTeacherTaskSummary } from "@/lib/teacher-tasks/queries";
import { getDiscrepancySummary } from "@/lib/monitoring/discrepancies";
import { buildComplianceStats, type ComplianceStats } from "@/lib/monitoring/counts";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import type { SchoolHeadTab } from "@/components/school-head/school-head-page";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { Surface } from "@/components/ui/surface";
import { DonutRing } from "@/components/dashboard/lazy-charts";
import { Suspense } from "react";
import {
  GroupMiniCard,
  NoTrend,
  StatGroupSkeleton,
  SummaryUnavailable,
} from "@/components/admin/management/summary-cards";

/**
 * Compliance (owner 2026-12-01): Non-compliance, ARAL Monitoring and
 * Discrepancies as tabs of one section under Management. Each tab keeps its
 * own route, so old links and bookmarks still work.
 */
export type ComplianceTabKey = "non-compliance" | "aral" | "discrepancies";

export const COMPLIANCE_TITLE = "Compliance";

/**
 * The tab strip, with a count on each tab that has work waiting. The tabs sit
 * in the section layout, which cannot see a Super Admin's `?schoolId=`, so
 * `schoolId` is null there and the tabs show no counts.
 */
export async function complianceTabs(schoolId: string | null): Promise<SchoolHeadTab[]> {
  let counts: { nonCompliance?: number; aral?: number; discrepancies?: number } = {};
  if (schoolId) {
    try {
      const m = await getMonitoringCounts(schoolId, formatLocalDateKey(schoolToday()));
      counts = {
        nonCompliance: m.teachersWithPending,
        aral: m.aralTeachersWithPending,
        discrepancies: m.discrepancyTotal,
      };
    } catch (err) {
      // The tabs still work without their counts.
      console.error("[Compliance] failed to load tab counts:", err);
    }
  }
  const count = (n: number | undefined) => (n && n > 0 ? n : undefined);
  return [
    {
      key: "non-compliance",
      label: "Non-compliance",
      href: SCHOOL_HEAD_ROUTES.monitoringNonCompliance,
      count: count(counts.nonCompliance),
      emphasizeCount: true,
    },
    {
      key: "aral",
      label: "ARAL Monitoring",
      href: SCHOOL_HEAD_ROUTES.monitoringAral,
      count: count(counts.aral),
      emphasizeCount: true,
    },
    {
      key: "discrepancies",
      label: "Discrepancies",
      href: SCHOOL_HEAD_ROUTES.monitoringDiscrepancies,
      count: count(counts.discrepancies),
      emphasizeCount: true,
    },
  ];
}

/** The section's hero, the same on every tab. */
export function ComplianceHero() {
  return (
    <SchoolHeadHero
      eyebrow="Management"
      eyebrowIcon={ClipboardCheck}
      title={COMPLIANCE_TITLE}
      subtitle="Who is behind, and which records need fixing."
    />
  );
}

const RING_COLORS = ["hsl(217 91% 56%)", "hsl(224 76% 40%)", "hsl(213 94% 78%)"] as const;

/**
 * The two stat groups above the Compliance tabs (owner 2026-12-01), in the
 * Teachers page's layout. All tasks: every task that applies to a teacher this
 * period, then Completed and Pending tasks, and the ARAL Monitoring and
 * Discrepancies tab counts. Pending tasks: teachers not done with Attendance,
 * Reading level and MOSY.
 */
async function ComplianceStatGroupsBody({ schoolId }: { schoolId: string }) {
  let stats: ComplianceStats;
  try {
    const [tasks, discrepancies] = await Promise.all([
      getTeacherTaskSummary(schoolId, formatLocalDateKey(schoolToday())),
      getDiscrepancySummary(schoolId),
    ]);
    stats = buildComplianceStats(tasks, discrepancies);
  } catch (err) {
    console.error("[Compliance] failed to load stat groups:", err);
    return <SummaryUnavailable what="compliance" />;
  }

  const ring = [
    { name: "Attendance", value: stats.pendingByTask.attendance },
    { name: "Reading level", value: stats.pendingByTask.readingLevel },
    { name: "MOSY", value: stats.pendingByTask.mosy },
  ].map((e, i) => ({ ...e, color: RING_COLORS[i]! }));
  const ringTotal = ring.reduce((sum, e) => sum + e.value, 0);

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface as="section" aria-label="All tasks" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5">
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">All tasks</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]">{stats.allTasks}</p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <GroupMiniCard accent label="Completed" value={stats.completed} icon={BadgeCheck} />
              <GroupMiniCard label="Pending tasks" value={stats.pending} icon={ListTodo} />
              <GroupMiniCard label="ARAL" value={stats.aralTeachersBehind} icon={Sparkles} />
              <GroupMiniCard label="Discrepancies" value={stats.discrepancies} icon={FileWarning} />
            </div>
          </div>
        </Surface>
      </div>
      <Surface as="section" aria-label="Pending tasks" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:col-span-4">
        <PhoneFold
          label="Pending tasks"
          className="flex flex-1 flex-col gap-2 sm:gap-4"
          heading={<h2 className="pt-1 text-sm font-medium text-muted-foreground">Pending tasks</h2>}
        >
          <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col xl:flex-row">
            <div className="relative shrink-0">
              <DonutRing
                data={
                  ringTotal > 0
                    ? ring
                    : [{ name: "None pending", value: 1, color: "hsl(var(--muted))" }]
                }
                size={176}
              />
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-3xl font-bold tabular-nums tracking-tight">{ringTotal}</p>
                <p className="text-2xs text-muted-foreground">not done</p>
              </div>
            </div>
            <ul className="w-full min-w-0 space-y-2.5 sm:max-w-64">
              {ring.map((e) => (
                <li key={e.name} className="flex min-w-0 items-center gap-2.5">
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{e.name}</p>
                    <p className="text-2xs text-muted-foreground">Teachers not done</p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums">{e.value}</p>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-2xs text-muted-foreground">Teachers behind on each task for the period checked.</p>
        </PhoneFold>
      </Surface>
    </div>
  );
}

/** The stat groups, streamed in on their own so the tabs never wait on them. */
export function ComplianceStatGroups({ schoolId }: { schoolId: string }) {
  return (
    <Suspense fallback={<StatGroupSkeleton variant="teachers" />}>
      <ComplianceStatGroupsBody schoolId={schoolId} />
    </Suspense>
  );
}
