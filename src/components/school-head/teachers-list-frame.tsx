import type { ReactNode } from "react";
import { ListLayout } from "@/components/admin/management/list-layout";
import { ListLinkTabs } from "@/components/admin/management/list-tabs";
import { schoolHeadHref, type SchoolHeadView } from "@/components/school-head/school-head-page";
import { teacherWorkspaceTabs, type TeacherTabCounts } from "@/components/school-head/workspace-tabs";

/**
 * The Teachers tabs as a strip inside the list card, the way every managed
 * list shows its tabs (owner 2026-12-01). Each tab stays its own route.
 */
export function teacherTabsStrip(
  view: SchoolHeadView,
  counts: TeacherTabCounts,
  active: string
): ReactNode {
  return (
    <ListLinkTabs
      label="Teacher lists"
      current={active}
      tabs={teacherWorkspaceTabs(counts).map((tab) => ({
        key: tab.key,
        label: tab.label,
        href: schoolHeadHref(view, tab.href),
        count: tab.count,
      }))}
    />
  );
}

/**
 * A Teachers tab without its own list layout (Pending, Declined, Removed, and
 * every tab's loading state): the shared list card with the tab strip on top.
 */
export function TeachersListFrame({
  view,
  counts,
  active,
  children,
}: {
  view: SchoolHeadView;
  counts: TeacherTabCounts;
  active: string;
  children: ReactNode;
}) {
  return <ListLayout tabs={teacherTabsStrip(view, counts, active)}>{children}</ListLayout>;
}
