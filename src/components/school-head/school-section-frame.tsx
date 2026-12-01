import { BadgeCheck, CalendarRange, FileWarning, Layers, School } from "lucide-react";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import type { TabNavItem } from "@/components/school-head/tab-nav";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { Surface } from "@/components/ui/surface";
import { DonutRing } from "@/components/dashboard/lazy-charts";
import { GroupMiniCard, NoTrend } from "@/components/admin/management/summary-cards";

/**
 * School (owner 2026-12-01): Grade and Section, School Year, End-of-Term
 * Subjects and Kindergarten Checklist as tabs of one section under
 * Management. Each tab keeps its URL; the pages sit in the `(school-section)`
 * route group so they share one layout, which keeps the hero, stat groups and
 * tabs on screen while you switch tabs.
 */
export const SCHOOL_SECTION_TABS: TabNavItem[] = [
  { key: "grade-section", label: "Grade and Section", href: SCHOOL_HEAD_ROUTES.school },
  { key: "school-year", label: "School Year", href: SCHOOL_HEAD_ROUTES.schoolYears },
  { key: "term-subjects", label: "End-of-Term Subjects", href: SCHOOL_HEAD_ROUTES.termSubjects },
  { key: "kinder-checklist", label: "Kindergarten Checklist", href: SCHOOL_HEAD_ROUTES.kinderChecklist },
];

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
export function SchoolSectionStatGroups() {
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
              <GroupMiniCard label="Placeholder two" value={8} icon={Layers} />
              <GroupMiniCard label="Placeholder three" value={3} icon={CalendarRange} />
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

