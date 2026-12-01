import { BadgeCheck, ClipboardCheck, FileWarning, Sparkles, Users } from "lucide-react";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { getMonitoringCounts } from "@/lib/monitoring/load";
import { formatLocalDateKey, schoolToday } from "@/lib/date-keys";
import type { SchoolHeadTab } from "@/components/school-head/school-head-page";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { Surface } from "@/components/ui/surface";
import { DonutRing } from "@/components/dashboard/lazy-charts";
import { GroupMiniCard, NoTrend } from "@/components/admin/management/summary-cards";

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

// PLACEHOLDER (owner 2026-12-01): the two stat groups take the Teachers page's
// shape with stand-in labels and numbers until the real figures are decided.
const PLACEHOLDER_RING = [
  { name: "Placeholder A", hint: "Placeholder detail", value: 4.2, color: "hsl(217 91% 56%)" },
  { name: "Placeholder B", hint: "Placeholder detail", value: 2.6, color: "hsl(224 76% 40%)" },
  { name: "Placeholder C", hint: "Placeholder detail", value: 1.5, color: "hsl(213 94% 78%)" },
] as const;

/**
 * Two stat groups above the tabs, in the Teachers page's layout: a headline
 * figure with four breakdown cards, and a ring with its legend. Placeholder
 * text and numbers for now.
 */
export function ComplianceStatGroups() {
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-6">
        <Surface
          as="section"
          aria-label="Placeholder headline (placeholder figures)"
          className="flex min-w-0 flex-col gap-4 p-4 sm:p-5"
        >
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">Placeholder headline</h2>
          <div className="flex flex-col gap-2">
            <p className="text-4xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]">24</p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">Breakdown</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <GroupMiniCard accent label="Placeholder one" value={12} icon={BadgeCheck} />
              <GroupMiniCard label="Placeholder two" value={8} icon={Users} />
              <GroupMiniCard label="Placeholder three" value={3} icon={Sparkles} />
              <GroupMiniCard label="Placeholder four" value={1} icon={FileWarning} />
            </div>
          </div>
        </Surface>
      </div>
      <Surface
        as="section"
        aria-label="Placeholder chart (placeholder figures)"
        className="flex min-w-0 flex-col gap-4 p-4 sm:p-5 lg:col-span-4"
      >
        <h2 className="pt-1 text-sm font-medium text-muted-foreground">Placeholder chart</h2>
        <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row sm:justify-center lg:flex-col xl:flex-row">
          <div className="relative shrink-0">
            <DonutRing
              data={PLACEHOLDER_RING.map(({ name, value, color }) => ({ name, value, color }))}
              size={176}
            />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-3xl font-bold tabular-nums tracking-tight">3.7</p>
              <p className="text-2xs text-muted-foreground">placeholder</p>
            </div>
          </div>
          <ul className="w-full min-w-0 space-y-2.5 sm:max-w-64">
            {PLACEHOLDER_RING.map((e) => (
              <li key={e.name} className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{e.name}</p>
                  <p className="text-2xs text-muted-foreground">{e.hint}</p>
                </div>
                <p className="text-sm font-semibold tabular-nums">{e.value.toFixed(1)}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-2xs text-muted-foreground">Placeholder caption for this chart.</p>
      </Surface>
    </div>
  );
}
