import { Suspense, type ReactNode } from "react";
import { getAdminMetricCounts } from "@/lib/dashboard/aggregates";
import { getAdminBento, type AdminBento } from "@/lib/dashboard/admin-bento";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import type { AdminScope } from "@/lib/auth/admin-scope";
import { DIVISION_SCOPE } from "@/lib/dashboard/admin-fence";
import { DIVISION_DASHBOARD_LINKS, type AdminDashboardLinks } from "@/lib/dashboard/admin-links";
import { teacherBannerSrc } from "@/lib/dashboard/banner";
import { Callout } from "@/components/ui/callout";
import { IntroFade } from "@/components/ui/intro-fade";
import { SchoolHeadGreetingHero } from "@/components/dashboard/school-head/greeting-hero";
import { SchoolAttentionPanel } from "@/components/dashboard/school-head/attention-panel";
import {
  AdminChartsSection,
  AdminLearnerMixSection,
} from "@/components/dashboard/admin-dashboard-sections";
import { AdminChartsSkeleton, AdminLearnerMixSkeleton } from "./dashboard-skeleton";
import { buildAdminAttention } from "./attention";
import { AdminBentoStats } from "./bento-stats";

/**
 * Loads the Super Admin dashboard's headline figures once and returns the hero
 * and body separately, the way `loadSchoolHeadDashboard` does. Composes the
 * School Head dashboard's own pieces (greeting hero, attention panel)
 * rather than forking them; the stat area is its own bento
 * (`AdminBentoStats`).
 */
export async function loadAdminDashboard({
  firstName,
  schoolYear,
  scope = DIVISION_SCOPE,
  links = DIVISION_DASHBOARD_LINKS,
  subtitle = "Here's how every school is doing today.",
}: {
  firstName: string;
  /** The School Year picker's choice (`?sy=`); the current year when absent or unknown. */
  schoolYear?: string | null;
  /** Whose schools every figure counts: the division, or a District Admin's districts. */
  scope?: AdminScope;
  /** Which portal the cards and rows open. */
  links?: AdminDashboardLinks;
  subtitle?: string;
}): Promise<{ hero: ReactNode; body: ReactNode }> {
  let metrics: Awaited<ReturnType<typeof getAdminMetricCounts>> | null = null;
  let bento: AdminBento | null = null;
  const [metricsResult, bentoResult] = await Promise.allSettled([
    getAdminMetricCounts(scope),
    getAdminBento(schoolYear, scope),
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
      art={false}
      wave={false}
      subtitle={subtitle}
    />
  );

  const body = (
    // The page frame (`AdminPage` framed) supplies the glass and its light;
    // this is only the column of sections inside it.
    <div className="flex min-w-0 flex-col gap-4">
      {!metrics || !bento ? (
        <Callout title="Some figures could not be loaded">
          The connection to the records database failed. Your data is safe — reload the
          page to try again.
        </Callout>
      ) : null}

      {/* Same layout as the teacher dashboard (owner 2026-12-07): below xl the
          attention list sits between the stats and the charts row. */}
      <div className="relative z-10 grid grid-cols-1 min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        {bento ? (
          <div className="min-w-0 xl:col-start-1 xl:row-start-1">
            <AdminBentoStats bento={bento} links={links} />
          </div>
        ) : null}

        <aside className="flex min-w-0 flex-col gap-4 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          {/* No calendar (owner 2026-11-29) and no Quick Actions (owner
              2026-12-07): Needs your attention fills the rail to the bottom of
              the row on desktop, so it leaves no empty space beside the stats. */}
          <IntroFade stage={3}>
            <SchoolAttentionPanel
              items={buildAdminAttention(metrics, links)}
              iconClassName="border-transparent bg-warning-400 text-warning-950 shadow-sm dark:border-transparent dark:bg-warning-400"
              className="xl:flex-1"
              fillColumn
            />
          </IntroFade>
        </aside>

        <div className="min-w-0 xl:col-start-1 xl:row-start-2">
          <Suspense fallback={<AdminLearnerMixSkeleton />}>
            <AdminLearnerMixSection scope={scope} links={links} />
          </Suspense>
        </div>
      </div>

      <Suspense fallback={<AdminChartsSkeleton />}>
        <AdminChartsSection scope={scope} />
      </Suspense>
    </div>
  );

  return { hero, body };
}
