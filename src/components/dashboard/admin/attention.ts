import type { AttentionItem } from "@/lib/dashboard/school-head-overview";
import { DIVISION_DASHBOARD_LINKS, type AdminDashboardLinks } from "@/lib/dashboard/admin-links";

/** The subset of `getAdminMetricCounts()` the attention rail reads. */
export type AdminAttentionCounts = {
  schoolsTotal: number;
  schoolsInactive: number;
  pendingTeacherApprovals: number;
};

export const ADMIN_ATTENTION_HREFS = {
  newSchool: DIVISION_DASHBOARD_LINKS.newSchool,
  schools: DIVISION_DASHBOARD_LINKS.schools,
  inactiveSchools: DIVISION_DASHBOARD_LINKS.inactiveSchools,
  teacherAccounts: DIVISION_DASHBOARD_LINKS.teachers,
} as const;

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/**
 * The Super Admin dashboard's "Needs your attention" rows, in the
 * `AttentionItem` shape `SchoolAttentionPanel` already renders. `null` counts
 * mean the figures failed to load: say so rather than claiming "all clear".
 * `links` picks the portal the rows open; a reader who cannot add schools
 * (`newSchool: null`) is told the division office registers them.
 */
export function buildAdminAttention(
  counts: AdminAttentionCounts | null,
  links: AdminDashboardLinks = DIVISION_DASHBOARD_LINKS
): AttentionItem[] {
  if (!counts) {
    return [
      {
        id: "unavailable",
        label: "Figures unavailable",
        detail: "The dashboard counts could not be loaded. Reload to try again.",
        href: "",
        badge: null,
        tone: "muted",
      },
    ];
  }

  const items: AttentionItem[] = [];

  if (counts.schoolsTotal === 0) {
    items.push({
      id: "no-schools",
      label: links.newSchool ? "Add your first school" : "No schools yet",
      detail: links.newSchool
        ? "No schools are registered yet"
        : "The division office registers the schools in your districts",
      href: links.newSchool ?? "",
      badge: null,
      tone: "primary",
    });
  }

  if (counts.schoolsInactive > 0) {
    items.push({
      id: "inactive-schools",
      label: "Inactive schools",
      detail: `${plural(counts.schoolsInactive, "school is", "schools are")} switched off`,
      href: links.inactiveSchools,
      badge: String(counts.schoolsInactive),
      tone: "amber",
    });
  }

  if (counts.pendingTeacherApprovals > 0) {
    items.push({
      id: "pending-teachers",
      label: "Teacher registrations waiting",
      detail: "Awaiting their School Head's approval",
      href: links.teachers,
      badge: String(counts.pendingTeacherApprovals),
      tone: "amber",
    });
  }

  // Finished checks follow with a check mark (owner 2026-12-01); they stand in
  // for the old "All clear" row.
  const done = (id: string, label: string, detail: string, href: string): AttentionItem => ({
    id: `done:${id}`,
    label,
    detail,
    href,
    badge: null,
    tone: "muted",
    done: true,
  });
  if (counts.schoolsTotal > 0) {
    items.push(
      done("schools", "Schools registered", plural(counts.schoolsTotal, "school is", "schools are") + " in LITRACK", links.schools)
    );
  }
  if (counts.schoolsTotal > 0 && counts.schoolsInactive === 0) {
    items.push(done("active", "Every school is switched on", "No inactive schools", links.schools));
  }
  if (counts.pendingTeacherApprovals === 0) {
    items.push(
      done("approvals", "No registrations waiting", "Every teacher registration has a decision", links.teachers)
    );
  }

  return items;
}

/** The hero's meta chip: how many schools, and how many are live. */
export function buildAdminMetaLabel(
  counts: Pick<AdminAttentionCounts, "schoolsTotal" | "schoolsInactive"> | null
): string | undefined {
  if (!counts) return undefined;
  if (counts.schoolsTotal === 0) return "No schools yet";
  const active = counts.schoolsTotal - counts.schoolsInactive;
  return `${plural(counts.schoolsTotal, "school", "schools")} · ${active} active · ${counts.schoolsInactive} inactive`;
}
