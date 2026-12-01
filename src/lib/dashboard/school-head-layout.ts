/**
 * Which School Head dashboard layout this browser shows (owner 2026-12-01):
 * the classic one, or the new one in the Super Admin dashboard's layout.
 * Pure, so both the page (server) and the toggle (client) import it.
 */
export type SchoolHeadDashboardLayout = "classic" | "new";

export const SCHOOL_HEAD_DASHBOARD_LAYOUT_COOKIE = "sh-dashboard-layout";

/** Anything but "new" is the classic layout, so a missing or odd cookie changes nothing. */
export function parseSchoolHeadDashboardLayout(raw: string | undefined): SchoolHeadDashboardLayout {
  return raw === "new" ? "new" : "classic";
}

/** Browser only: remember the choice for a year, for this browser. */
export function rememberSchoolHeadDashboardLayout(layout: SchoolHeadDashboardLayout): void {
  document.cookie = `${SCHOOL_HEAD_DASHBOARD_LAYOUT_COOKIE}=${layout}; path=/; max-age=31536000; samesite=lax`;
}
