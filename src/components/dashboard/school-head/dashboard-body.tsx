import type { ReactNode } from "react";
import { Surface } from "@/components/ui/surface";
import { Callout } from "@/components/ui/callout";
import { PrefetchLink } from "@/components/nav/prefetch-link";
import {
  getSchoolHeadOverview,
  buildSchoolHeadAttention,
  buildSchoolHeadDoneItems,
  type AttentionItem,
  type SchoolHeadAttentionHrefs,
} from "@/lib/dashboard/school-head-overview";
import { getSchoolHeadBento, type SchoolHeadBento } from "@/lib/dashboard/school-head-bento";
import { getAuthSession } from "@/lib/auth/auth-session";
import { countIncomingTransfers } from "@/lib/transfers/notify";
import { AdviserlessSectionsNotice } from "@/components/school-head/adviserless-sections-notice";
import type { SchoolHeadView } from "@/components/school-head/school-head-page";
import { SchoolHeadGreetingHero } from "./greeting-hero";
import { SchoolQuickActionsPanel } from "./attention-panel";
import { SchoolHeadNewDashboard } from "./new-dashboard";
import { recordAndCompareSchoolTrend, schoolTrendCounts } from "@/lib/dashboard/school-trend";
import { transferHref,
  teachersHref,
  teachersPendingHref,
  schoolGradeLevelsHref,
  aralHref,
  aralTeachersHref,
  schoolYearsHref,
  profilingHref,
  announcementsHref,
  learnersHref,
  transferRequestsHref,
  reportsHref,
  monitoringNonComplianceHref,
  monitoringAralHref,
  monitoringDiscrepanciesHref,
} from "./hrefs";
import { getMonitoringCounts } from "@/lib/monitoring/load";
import { buildMonitoringAttention } from "@/lib/monitoring/attention";
import type { MonitoringCounts } from "@/lib/monitoring/counts";
import { SchoolAttentionModal, type AttentionFigure } from "./attention-modal";

/**
 * Loads the School Head dashboard once and returns the hero and body
 * separately: the Super Admin badge row renders between them
 * (`school-head-page.tsx`). One layout since the Classic/New switch was
 * removed (owner 2026-12-01): the Super Admin dashboard's layout, with this
 * school's figures (`getSchoolHeadBento`) and teacher compliance from the
 * Monitoring counts.
 */
export async function loadSchoolHeadDashboard({
  view,
  displayName,
  bannerSrc,
}: {
  view: SchoolHeadView;
  /** The head's first name — or, for a Super Admin drilling in, the school's name. */
  displayName: string;
  /** A promise lets the page start the banner lookup without blocking these queries. */
  bannerSrc: string | Promise<string>;
}): Promise<{ hero: ReactNode; body: ReactNode }> {
  let data: Awaited<ReturnType<typeof getSchoolHeadOverview>> | null = null;
  let resolvedBannerSrc: string | null = null;
  try {
    [data, resolvedBannerSrc] = await Promise.all([
      getSchoolHeadOverview(view.schoolId),
      bannerSrc,
    ]);
  } catch (err) {
    console.error("[loadSchoolHeadDashboard] failed to load:", err);
  }

  if (!data || resolvedBannerSrc === null) {
    return {
      hero: null,
      body: (
        <Surface as="section" className="px-5 py-10 text-center">
          <h1 className="text-base font-semibold text-foreground">
            Your dashboard could not be loaded.
          </h1>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted-foreground">
            The connection to the records database failed. Your data is safe —
            reload the page, and tell your Super Admin if it keeps happening.
          </p>
        </Surface>
      ),
    };
  }

  const attentionHrefs: SchoolHeadAttentionHrefs = {
    // The approvals row is the only consumer of this href, and it exists to put
    // the head in front of the pending queue — the Active tab shows none of the
    // teachers it just counted.
    teachers: teachersPendingHref(view),
    gradeLevels: schoolGradeLevelsHref(view),
    years: schoolYearsHref(view),
    profiling: profilingHref(view),
    transferRequests: transferRequestsHref(view),
  };
  // Monitoring is extra: if its read fails the dashboard still renders, just
  // without those rows.
  // The figures are extra too: a failed read shows dashes, not an error page.
  const [monitoring, bento] = await Promise.all([
    getMonitoringCounts(view.schoolId, data.todayKey).catch((err): MonitoringCounts | null => {
      console.error("[loadSchoolHeadDashboard] monitoring counts failed:", err);
      return null;
    }),
    getSchoolHeadBento(view.schoolId).catch((err): SchoolHeadBento | null => {
      console.error("[loadSchoolHeadDashboard] dashboard figures failed:", err);
      return null;
    }),
  ]);
  // Today's figures go into the school's daily snapshot, and the chips
  // compare them with last week's (owner 2026-12-03). Never throws.
  const trend = await recordAndCompareSchoolTrend(
    view.schoolId,
    data.todayKey,
    schoolTrendCounts(bento, monitoring),
  );
  // The attention pop-up shows once per sign-in: key it on when this session
  // started. A failed read falls back to the day, the old once-a-day rule.
  let loginKey = data.todayKey;
  if (!view.isSuperAdminView) {
    try {
      const startedAt = (await getAuthSession())?.session.createdAt;
      if (startedAt) loginKey = `login-${new Date(startedAt).getTime()}`;
    } catch (err) {
      console.error("[loadSchoolHeadDashboard] session read failed:", err);
    }
  }
  const monitoringItems = monitoring
    ? buildMonitoringAttention(monitoring, {
        nonCompliance: monitoringNonComplianceHref(view),
        aral: monitoringAralHref(view),
        discrepancies: monitoringDiscrepanciesHref(view),
      })
    : [];
  const setupItems = buildSchoolHeadAttention(data, attentionHrefs);
  // Transfers other schools sent here. Extra like monitoring: a failed count
  // leaves the row out rather than failing the dashboard.
  let incomingTransfers = 0;
  try {
    incomingTransfers = await countIncomingTransfers(view.schoolId);
  } catch (err) {
    console.error("[loadSchoolHeadDashboard] incoming transfers count failed:", err);
  }
  const transferItems: AttentionItem[] =
    incomingTransfers > 0
      ? [
          {
            id: "incoming-transfers",
            label: "Incoming transfers to review",
            detail: "Other schools sent people to your school",
            href: transferHref(view),
            badge: String(incomingTransfers),
            tone: "amber",
          },
        ]
      : [];
  const openItems = [
    ...transferItems,
    ...monitoringItems,
    ...(monitoringItems.length + transferItems.length > 0
      ? setupItems.filter((i) => i.id !== "allclear")
      : setupItems),
  ];
  // Finished checks follow with a check mark (owner 2026-12-01); they replace
  // the "Nothing needs you right now" row.
  const doneItems = buildSchoolHeadDoneItems(
    { data, monitoring, incomingTransfers },
    {
      ...attentionHrefs,
      nonCompliance: monitoringNonComplianceHref(view),
      aral: monitoringAralHref(view),
      discrepancies: monitoringDiscrepanciesHref(view),
    }
  );
  const attentionItems: AttentionItem[] = [
    ...(doneItems.length > 0 ? openItems.filter((i) => i.id !== "allclear") : openItems),
    ...doneItems,
  ];

  // The daily pop-up: the same rows, plus three headline figures. Only for the
  // School Head themself — a Super Admin drilling in is not interrupted.
  const modalItems = attentionItems.filter((i) => i.href !== "" && !i.done);
  const figures: AttentionFigure[] = monitoring
    ? [
        {
          id: "teachers",
          label: "Teachers behind",
          value: `${monitoring.teachersWithPending} of ${monitoring.teachers}`,
          href: monitoringNonComplianceHref(view),
          icon: "teachers",
        },
        {
          id: "aral",
          label: "ARAL tutors behind",
          value: `${monitoring.aralTeachersWithPending} of ${monitoring.aralTeachers}`,
          href: monitoringAralHref(view),
          icon: "aral",
        },
        {
          id: "discrepancies",
          label: "Discrepancies",
          value: String(monitoring.discrepancyTotal),
          href: monitoringDiscrepanciesHref(view),
          icon: "discrepancies",
        },
      ]
    : [];

  // Same hero as the Super Admin dashboard (owner 2026-12-01): the shared
  // banner art, no waving hand, no quote and no meta chip.
  const hero = (
    <SchoolHeadGreetingHero
      firstName={displayName}
      todayKey={data.todayKey}
      bannerSrc={resolvedBannerSrc}
      art={false}
      wave={false}
      isSuperAdminView={view.isSuperAdminView}
    />
  );

  const quickActions = (
    <SchoolQuickActionsPanel
      isSuperAdminView={view.isSuperAdminView}
      announcementsHref={announcementsHref(view)}
      transferHref={learnersHref(view)}
      teachersHref={teachersHref(view)}
      reportsHref={reportsHref(view)}
    />
  );

  const body = (
    <div className="flex flex-col gap-4">
      {!view.isSuperAdminView ? (
        <SchoolAttentionModal
          schoolId={view.schoolId}
          loginKey={loginKey}
          figures={figures}
          items={modalItems}
        />
      ) : null}
      <AdviserlessSectionsNotice sections={data.adviserlessSections} />

      {!data.activeYear ? (
        <Callout title="No active school year">
          New learners will not get an Enrollment until you set one.{" "}
          <PrefetchLink
            href={schoolYearsHref(view)}
            prefetch={true}
            className="font-medium underline"
          >
            Manage school years
          </PrefetchLink>
        </Callout>
      ) : null}

      <SchoolHeadNewDashboard
        bento={bento}
        monitoring={monitoring}
        trend={trend}
        attention={attentionItems}
        quickActions={quickActions}
        hrefs={{
          learners: learnersHref(view),
          aral: aralHref(view),
          aralTeachers: aralTeachersHref(view),
          teachers: teachersHref(view),
          nonCompliance: monitoringNonComplianceHref(view),
          aralMonitoring: monitoringAralHref(view),
          discrepancies: monitoringDiscrepanciesHref(view),
        }}
      />
    </div>
  );

  return { hero, body };
}
