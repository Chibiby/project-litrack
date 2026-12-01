import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView } from "@/lib/school-head/view";
import { SchoolHeadPage } from "@/components/school-head/school-head-page";
import { loadSchoolHeadDashboard } from "@/components/dashboard/school-head/dashboard-body";
import { teacherBannerSrc } from "@/lib/dashboard/banner";
import { cookies } from "next/headers";
import {
  SCHOOL_HEAD_DASHBOARD_LAYOUT_COOKIE,
  parseSchoolHeadDashboardLayout,
} from "@/lib/dashboard/school-head-layout";

export const dynamic = "force-dynamic";

interface SchoolHeadDashboardProps {
  searchParams: Promise<{ schoolId?: string }>;
}

export default async function SchoolHeadDashboard({
  searchParams,
}: SchoolHeadDashboardProps) {
  const params = await searchParams;
  const { user, view } = await resolveSchoolHeadView(
    params.schoolId,
    SCHOOL_HEAD_ROUTES.dashboard
  );

  // The Super Admin dashboard's banner art for everyone (owner 2026-12-01),
  // so the hero no longer depends on the head's profile.
  const bannerSrc = teacherBannerSrc(null);

  const displayName = view.isSuperAdminView
    ? view.schoolName ?? "Unknown school"
    : user.firstName;

  const layout = parseSchoolHeadDashboardLayout(
    (await cookies()).get(SCHOOL_HEAD_DASHBOARD_LAYOUT_COOKIE)?.value
  );

  const { hero, body } = await loadSchoolHeadDashboard({
    view,
    displayName,
    bannerSrc,
    layout,
  });

  return (
    <SchoolHeadPage
      // The dashboard opens with its own greeting hero, so the frame's
      // generic title block would only repeat it. `hero` goes through the
      // `hero` prop so `SchoolHeadPage` can render the Super Admin badge row
      // between it and `body` — folding both into one slot pushed that badge
      // to the bottom of the page, below every chart.
      hero={hero ?? undefined}
      title={view.isSuperAdminView ? `Dashboard - ${displayName}` : `Welcome, ${user.firstName}`}
      view={view}
    >
      {body}
    </SchoolHeadPage>
  );
}
