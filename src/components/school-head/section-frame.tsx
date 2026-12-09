import type { ReactNode } from "react";
import { PageFrame } from "@/components/shell/page-frame";
import { SuperAdminViewBadge } from "@/components/school-head/school-head-page";
import type { SchoolHeadView } from "@/lib/school-head/view";
import { getCurrentUser } from "@/lib/auth/session";

/**
 * The school a section layout may show figures for: the signed-in School
 * Head's own. Null for anyone else — a Super Admin's school comes from
 * `?schoolId=`, which a layout cannot read, so the layout shows no figures and
 * the page shows them instead. Auth itself stays with the page
 * (`resolveSchoolHeadView`); this never redirects.
 */
export async function layoutSchoolId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.role === "SCHOOL_HEAD" ? user.schoolId : null;
}

/**
 * A School Head section whose tabs are separate routes (Compliance, Teachers).
 *
 * The section's `layout.tsx` renders this frame once: the hero, anything that
 * reads the same on every tab (a stat group) and the tab bar. A Next layout is
 * not re-rendered when you move between its child routes, so switching tabs
 * swaps only the content below the tabs; the tab's own `loading.tsx` draws a
 * skeleton for that content alone (owner 2026-12-01: tabs used to reload the
 * whole page).
 *
 * A layout never receives `searchParams`, so it cannot see a Super Admin's
 * `?schoolId=`. Anything that needs the school in view (the drill-down badge,
 * school figures for a Super Admin) is rendered by the page instead — see
 * `SectionPage`.
 */
export function SchoolHeadSectionLayout({
  hero,
  top,
  tabs,
  children,
}: {
  hero: ReactNode;
  /** Shown on every tab, between the hero and the tabs. */
  top?: ReactNode;
  /**
   * Usually a `SectionTabNav`. Drawn as the first row of a card that also
   * holds the tab's content. Tabs that live inside a list card go in the page
   * instead.
   */
  tabs?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main id="main-content" className="w-full p-4 pb-24 pt-1 lg:p-6 lg:pb-24 lg:pt-1">
      <PageFrame>
        <div className="mb-4">{hero}</div>
        {top ? <div className="mb-4">{top}</div> : null}
        {tabs ? (
          // The tabs and what they switch sit in one card (owner 2026-12-02),
          // like the Teachers list card.
          <section className="min-w-0 overflow-hidden snow-cap rounded-lg border border-border/60 bg-card">
            {tabs}
            <div className="min-w-0 p-3 sm:p-4">{children}</div>
          </section>
        ) : (
          children
        )}
      </PageFrame>
    </main>
  );
}

/**
 * A tab's page inside `SchoolHeadSectionLayout`: the Super Admin drill-down
 * badge (the layout cannot know the school), then the tab's content.
 */
export function SectionPage({
  view,
  superAdminTop,
  superAdminCaption,
  children,
  className = "space-y-6",
}: {
  view: SchoolHeadView;
  /**
   * What the layout shows a School Head above the tabs (figures for their own
   * school), drawn here instead for a Super Admin, whose school only the page
   * can see.
   */
  superAdminTop?: ReactNode;
  /** Replaces the drill-down badge's default "read-only" note. */
  superAdminCaption?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      {view.isSuperAdminView ? <SuperAdminViewBadge view={view} caption={superAdminCaption} /> : null}
      {view.isSuperAdminView ? superAdminTop : null}
      {children}
    </div>
  );
}
