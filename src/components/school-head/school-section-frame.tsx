import { Suspense } from "react";
import { PhoneFold } from "@/components/ui/phone-fold";
import { Layers, School, UserRoundCheck, Users } from "lucide-react";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { getSchoolSectionStats } from "@/lib/school-head/school-stats-load";
import { toSectionStackRows, type SchoolStats } from "@/lib/school-head/school-stats";
import { getAdviserlessSections } from "@/lib/teachers/adviserless";
import type { TabNavItem } from "@/components/school-head/tab-nav";
import { SectionTabNav } from "@/components/school-head/section-tab-nav";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { Surface } from "@/components/ui/surface";
import { CountUp } from "@/components/ui/count-up";
import { SectionStackedBarChart } from "@/components/dashboard/lazy-charts";
import { GroupMiniCard, NoTrend, SummaryUnavailable } from "@/components/admin/management/summary-cards";

/**
 * School (owner 2026-12-01): Grade and Section, Subject Assignment, School Year, End-of-Term
 * Subjects and Kindergarten Checklist as tabs of one section under
 * Management. Each tab keeps its URL; the pages sit in the `(school-section)`
 * route group so they share one layout, which keeps the hero, stat groups and
 * tabs on screen while you switch tabs.
 */
export const SCHOOL_SECTION_TABS: TabNavItem[] = [
  { key: "grade-section", label: "Grade and Section", href: SCHOOL_HEAD_ROUTES.school },
  { key: "subject-assignment", label: "Subject Assignment", href: SCHOOL_HEAD_ROUTES.subjectAssignment },
  { key: "school-year", label: "School Year", href: SCHOOL_HEAD_ROUTES.schoolYears },
  { key: "term-subjects", label: "End-of-Term Subjects", href: SCHOOL_HEAD_ROUTES.termSubjects },
  { key: "kinder-checklist", label: "Kindergarten Checklist", href: SCHOOL_HEAD_ROUTES.kinderChecklist },
];

/**
 * The tabs, with the sections that have learners but no adviser counted on
 * Grade and Section (owner 2026-12-10). A count that fails to load shows none.
 */
export async function SchoolSectionTabs({ schoolId }: { schoolId: string }) {
  const missing = await getAdviserlessSections(schoolId).then((s) => s.length, () => 0);
  return (
    <SectionTabNav
      items={SCHOOL_SECTION_TABS.map((tab) =>
        tab.key === "grade-section" && missing > 0
          ? {
              ...tab,
              count: missing,
              emphasizeCount: true,
              countLabel: missing === 1 ? "section has no adviser" : "sections have no adviser",
            }
          : tab
      )}
    />
  );
}

/** The section's hero, the same on every tab. */
export function SchoolSectionHero() {
  return (
    <SchoolHeadHero
      eyebrow="Management"
      eyebrowIcon={School}
      title="School"
      subtitle="Grades, sections, the school year and term setup."
    />
  );
}

const n = (value: number) => value.toLocaleString("en-US");

/**
 * The two stat groups above the tabs (owner 2026-12-02), in the Teachers
 * page's layout: grade levels as the headline with learners, advisers and
 * learners per section under it, and learners by grade stacked by section.
 */
async function SchoolSectionStatGroupsBody({ schoolId }: { schoolId: string }) {
  let stats: SchoolStats;
  try {
    stats = await getSchoolSectionStats(schoolId);
  } catch (err) {
    console.error("[School] failed to load stat groups:", err);
    return <SummaryUnavailable what="school" />;
  }
  const { rows, seriesCount } = toSectionStackRows(stats.byGrade);

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="min-w-0 lg:col-span-4">
        <Surface as="section" aria-label="Grade levels" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:h-full">
          <h2 className="pt-1 text-sm font-medium text-muted-foreground">Grade levels</h2>
          <div className="flex flex-col gap-2">
            <p className="text-3xl font-bold tabular-nums tracking-tight sm:text-[2.75rem]">
              <CountUp value={stats.gradeLevels} />
            </p>
            <NoTrend />
          </div>
          <div className="glass-card rounded-xl border border-foreground/[0.08] p-2.5 dark:border-white/10">
            <p className="px-1 pb-2 text-xs font-medium text-muted-foreground max-sm:sr-only">Breakdown</p>
            <div className="grid grid-cols-3 gap-2">
              <GroupMiniCard accent label="Total learners" value={stats.totalLearners} icon={Users} />
              <GroupMiniCard label="Total advisers" value={stats.advisers} icon={UserRoundCheck} />
              <GroupMiniCard
                label="Average learners per section"
                value={stats.averagePerSection ?? 0}
                icon={Layers}
              />
            </div>
          </div>
        </Surface>
      </div>
      <Surface as="section" aria-label="Learners by grade" className="flex min-w-0 flex-col gap-2 p-4 sm:gap-4 sm:p-5 lg:col-span-6">
        <PhoneFold
          label="Learners by grade"
          className="flex flex-1 flex-col gap-2 sm:gap-4"
          heading={<h2 className="pt-1 text-sm font-medium text-muted-foreground">Learners by grade</h2>}
        >
          {rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Appears once the school adds sections.</p>
          ) : (
            <>
              <SectionStackedBarChart rows={rows} seriesCount={seriesCount} height={208} />
              <ul className="sr-only">
                {stats.byGrade.map((g) => (
                  <li key={g.grade}>
                    {g.label}: {n(g.total)} learners
                    {g.sections.map((s) => `, ${s.name} ${n(s.count)}`).join("")}
                  </li>
                ))}
              </ul>
              <p className="text-2xs text-muted-foreground">Each column is split by section. Hover or tap a part to see its section.</p>
            </>
          )}
        </PhoneFold>
      </Surface>
    </div>
  );
}

/** Loading shape of the stat groups: three breakdown cards beside a bar chart. */
function SchoolSectionStatGroupsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading figures" className="grid min-w-0 gap-4 lg:grid-cols-10">
      <div className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 sm:p-5 lg:col-span-4">
        <div className="skeleton-shimmer h-4 w-28 rounded" />
        <div className="space-y-2">
          <div className="skeleton-shimmer h-10 w-20 rounded-md sm:h-12" />
          <div className="skeleton-shimmer h-3 w-20 rounded" />
        </div>
        <div className="rounded-xl border p-2.5">
          <div className="skeleton-shimmer mb-2 ml-1 h-3 w-16 rounded" />
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="skeleton-shimmer h-[6.5rem] rounded-lg" />
            ))}
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 sm:p-5 lg:col-span-6">
        <div className="skeleton-shimmer h-4 w-36 rounded" />
        <div className="flex h-[208px] items-end gap-2 px-2">
          {[40, 88, 80, 92, 76, 84, 70].map((h, i) => (
            <div key={i} className="skeleton-shimmer flex-1 rounded-t" style={{ height: `${h}%` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** The stat groups, streamed in on their own so the hero and tabs never wait on them. */
export function SchoolSectionStatGroups({ schoolId }: { schoolId: string }) {
  return (
    <Suspense fallback={<SchoolSectionStatGroupsSkeleton />}>
      <SchoolSectionStatGroupsBody schoolId={schoolId} />
    </Suspense>
  );
}

