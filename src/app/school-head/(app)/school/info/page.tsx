import { redirect } from "next/navigation";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";

/**
 * The School group's Overview page moved to Settings > School (owner
 * 2026-12-01). Kept as a redirect so bookmarks and old links still land.
 */
export default function LegacySchoolOverviewPage() {
  redirect(SCHOOL_HEAD_ROUTES.settingsSchool);
}
