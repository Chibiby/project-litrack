"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { ListLayout } from "@/components/admin/management/list-layout";
import { ListLinkTabs } from "@/components/admin/management/list-tabs";
import { TableSectionSkeleton } from "@/components/loading/table-section-skeleton";
import { RouteLoadingOverlay } from "@/components/loading/route-loading-overlay";
import { ListPreviewSkeleton } from "@/components/loading/list-layout-skeleton";
import { TEACHER_TABS, teacherWorkspaceTabs, type TeacherTabCounts } from "@/components/school-head/workspace-tabs";

/**
 * Client pieces of the Teachers section layout. The layout is not re-rendered
 * when you switch tabs, so whatever differs per tab reads the URL here.
 */

const SUBTITLES: Record<string, string> = {
  [SCHOOL_HEAD_ROUTES.teachersPending]: "Registrations waiting on you.",
  [SCHOOL_HEAD_ROUTES.teachersInactive]: "Teachers who cannot sign in.",
  [SCHOOL_HEAD_ROUTES.teachersDeclined]: "Registrations you declined.",
  [SCHOOL_HEAD_ROUTES.teachersRemoved]: "Teachers removed from this school.",
};

/** The hero's one line, which names the tab you are on. */
export function TeachersHeroSubtitle() {
  return <>{SUBTITLES[usePathname()] ?? "Everyone who can sign in here."}</>;
}

const NO_COUNTS: TeacherTabCounts = {
  active: 0,
  aral: 0,
  volunteers: 0,
  pending: 0,
  inactive: 0,
  declined: 0,
  removed: 0,
};

/**
 * A Teachers tab while it loads: the list card with its real tab strip (the
 * tab you picked already marked) over a table skeleton. The Pending count
 * comes back with the page.
 */
const PREVIEW_TABS = new Set<string>([TEACHER_TABS.active, TEACHER_TABS.aral, TEACHER_TABS.volunteers]);

export function TeachersListLoading({ rows = 8, columns = 7 }: { rows?: number; columns?: number }) {
  const pathname = usePathname();
  const schoolId = useSearchParams().get("schoolId");
  const tabs = teacherWorkspaceTabs(NO_COUNTS);
  const current =
    tabs
      .filter((t) => pathname === t.href || pathname.startsWith(`${t.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.key ?? "";
  // The active-roster tabs carry the Preview panel; the request lists do not.
  const hasPreview = PREVIEW_TABS.has(current);
  return (
    <RouteLoadingOverlay>
      <div className={hasPreview ? "grid gap-4 lg:grid-cols-10 lg:items-start" : undefined}>
      <ListLayout
        className={hasPreview ? "min-w-0 lg:col-span-7" : undefined}
        tabs={
          <ListLinkTabs
            label="Teacher lists"
            current={current}
            tabs={tabs.map((t) => ({
              key: t.key,
              label: t.label,
              href: schoolId ? `${t.href}?schoolId=${encodeURIComponent(schoolId)}` : t.href,
            }))}
          />
        }
      >
        <TableSectionSkeleton rows={rows} columns={columns} showToolbar={false} bare />
      </ListLayout>
      {hasPreview ? <ListPreviewSkeleton /> : null}
      </div>
    </RouteLoadingOverlay>
  );
}
