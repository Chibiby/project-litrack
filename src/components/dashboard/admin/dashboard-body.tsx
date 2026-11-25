import { Suspense, type ReactNode } from "react";
import { getAdminMetricCounts } from "@/lib/dashboard/aggregates";
import { getAdminBento, type AdminBento } from "@/lib/dashboard/admin-bento";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import { teacherBannerSrc } from "@/lib/dashboard/banner";
import { Callout } from "@/components/ui/callout";
import { DashboardGlass } from "@/components/dashboard/dashboard-glass";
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
import { AdminBentoStats } from "./bento-stats";

/**
 * Loads the Super Admin dashboard's headline figures once and returns the hero
 * and body separately, the way `loadSchoolHeadDashboard` does. Composes the
 * School Head dashboard's own pieces (greeting hero, attention panel,
 * calendar) rather than forking them; the stat area is its own bento
 * (`AdminBentoStats`).
 */
export async function loadAdminDashboard({
  firstName,
  isDeveloperAdmin,
  schoolYear,
}: {
  firstName: string;
  /** Picks the fourth Quick Action; see `AdminQuickActionsPanel`. */
  isDeveloperAdmin: boolean;
  /** The School Year picker's choice (`?sy=`); the current year when absent or unknown. */
  schoolYear?: string | null;
}): Promise<{ hero: ReactNode; body: ReactNode }> {
  let metrics: Awaited<ReturnType<typeof getAdminMetricCounts>> | null = null;
  let bento: AdminBento | null = null;
  const [metricsResult, bentoResult] = await Promise.allSettled([
    getAdminMetricCounts(),
    getAdminBento(schoolYear),
  ]);
  if (metricsResult.status === "fulfilled") metrics = metricsResult.value;
  else console.error("[loadAdminDashboard] failed to load:", metricsResult.reason);
  if (bentoResult.status === "fulfilled") bento = bentoResult.value;
  else console.error("[loadAdminDashboard] failed to load the stat area:", bentoResult.reason);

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

  const body = (
    <DashboardGlass className="flex min-w-0 flex-col gap-4">
      {!metrics || !bento ? (
        <Callout title="Some figures could not be loaded">
          The connection to the records database failed. Your data is safe — reload the
          page to try again.
        </Callout>
      ) : null}

      {/* Desktop: the stat row rises into the hero's cloud fade, as on the
          School Head and teacher dashboards. */}
      <div className="relative z-10 grid grid-cols-1 min-w-0 gap-4 lg:-mt-16 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4">
          {bento ? <AdminBentoStats bento={bento} /> : null}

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
