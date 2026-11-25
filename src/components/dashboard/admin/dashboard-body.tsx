import { Suspense, type ReactNode } from "react";
import {
  AlertTriangle,
  GraduationCap,
  School,
  Sparkles,
  Users,
} from "lucide-react";
import { getAdminMetricCounts } from "@/lib/dashboard/aggregates";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { teacherBannerSrc } from "@/lib/dashboard/banner";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
import { Callout } from "@/components/ui/callout";
import { DashboardGlass } from "@/components/dashboard/dashboard-glass";
import { STAT_GRID, StatCard } from "@/components/dashboard/teacher/stat-cards";
import { CalendarCard } from "@/components/dashboard/teacher/calendar-card";
import { SchoolHeadGreetingHero } from "@/components/dashboard/school-head/greeting-hero";
import { SchoolAttentionPanel } from "@/components/dashboard/school-head/attention-panel";
import {
  AdminChartsSection,
  AdminLearnerMixSection,
  AdminRecentSchoolsSection,
} from "@/components/dashboard/admin-dashboard-sections";
import { ChartSectionSkeleton, ListCardSkeleton } from "@/components/loading";
import { AdminQuickActionsPanel } from "./quick-actions-panel";
import { buildAdminAttention } from "./attention";

/**
 * Loads the Super Admin dashboard's headline figures once and returns the hero
 * and body separately, the way `loadSchoolHeadDashboard` does. Composes the
 * School Head dashboard's own pieces (greeting hero, six-card stat row,
 * attention panel, calendar) rather than forking them.
 */
export async function loadAdminDashboard({
  firstName,
  isDeveloperAdmin,
}: {
  firstName: string;
  /** Picks the fourth Quick Action; see `AdminQuickActionsPanel`. */
  isDeveloperAdmin: boolean;
}): Promise<{ hero: ReactNode; body: ReactNode }> {
  let metrics: Awaited<ReturnType<typeof getAdminMetricCounts>> | null = null;
  try {
    metrics = await getAdminMetricCounts();
  } catch (err) {
    console.error("[loadAdminDashboard] failed to load:", err);
  }

  const todayKey = formatLocalDateKey(schoolToday());

  const hero = (
    <SchoolHeadGreetingHero
      firstName={firstName}
      todayKey={todayKey}
      bannerSrc={teacherBannerSrc(null)}
      wave={false}
      subtitle="Here's how every school is doing today."
    />
  );

  const pending = metrics?.pendingTeacherApprovals ?? 0;

  const body = (
    <DashboardGlass className="flex min-w-0 flex-col gap-4">
      {!metrics ? (
        <Callout title="Some figures could not be loaded">
          The connection to the records database failed. Your data is safe — reload the
          page to try again.
        </Callout>
      ) : null}

      {/* Desktop: the stat row rises into the hero's cloud fade, as on the
          School Head and teacher dashboards. */}
      <div className="relative z-10 grid grid-cols-1 min-w-0 gap-4 lg:-mt-16 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          {/* Five cards: the last one fills its row, so no gap sits beside it. */}
          <div className={`${STAT_GRID} [&>*:last-child:nth-child(odd)]:col-span-full`}>
            <StatCard
              title="Schools"
              value={metrics?.schoolsTotal ?? 0}
              icon={School}
              tone="primary"
              action={{ label: "View schools", href: ADMIN_ROUTES.schools }}
            />
            <StatCard
              title="Teachers"
              value={metrics?.teacherCount ?? 0}
              icon={Users}
              tone="primary"
              action={{ label: "View teachers", href: ADMIN_ROUTES.teachers }}
            />
            <StatCard
              title="Learners"
              value={metrics?.learnerCount ?? 0}
              icon={GraduationCap}
              tone="amber"
              action={{ label: "View learners", href: ADMIN_ROUTES.learners }}
            />
            <StatCard
              title="ARAL learners"
              value={metrics?.aralCount ?? 0}
              icon={Sparkles}
              tone="violet"
              href={ADMIN_ROUTES.divisionSummary}
            />
            <StatCard
              title="Pending teachers"
              value={pending}
              icon={AlertTriangle}
              tone={pending > 0 ? "amber" : "neutral"}
              action={{ label: "Review", href: ADMIN_ROUTES.teachers }}
            />
          </div>

          <Suspense fallback={<ChartSectionSkeleton columns={2} />}>
            <AdminLearnerMixSection />
          </Suspense>
        </div>

        <aside className="flex min-w-0 flex-col gap-4 xl:relative xl:z-10 xl:-mt-4">
          <div className="hidden xl:block">
            <CalendarCard todayKey={todayKey} />
          </div>
          <SchoolAttentionPanel items={buildAdminAttention(metrics)} />
        </aside>
      </div>

      <AdminQuickActionsPanel isDeveloperAdmin={isDeveloperAdmin} />

      <Suspense fallback={<ChartSectionSkeleton columns={2} />}>
        <AdminChartsSection />
      </Suspense>

      <Suspense fallback={<ListCardSkeleton items={5} />}>
        <AdminRecentSchoolsSection />
      </Suspense>
    </DashboardGlass>
  );

  return { hero, body };
}
