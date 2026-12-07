import { ADMIN_ROUTES } from "@/lib/routes/admin";
import { DISTRICT_ROUTES, type DistrictSummaryFacetId } from "@/lib/routes/district";

/**
 * Where the admin dashboard's cards and rows lead. The Division and District
 * Admin dashboards share one layout; each opens its own portal's pages.
 * `newSchool` is null where the reader cannot add schools.
 */
export type AdminDashboardLinks = {
  learners: string;
  schools: string;
  inactiveSchools: string;
  teachers: string;
  aralTutors: string;
  newSchool: string | null;
  summaryFacet: (facet: DistrictSummaryFacetId) => string;
};

export const DIVISION_DASHBOARD_LINKS: AdminDashboardLinks = {
  learners: ADMIN_ROUTES.learners,
  schools: ADMIN_ROUTES.schools,
  inactiveSchools: `${ADMIN_ROUTES.schools}?status=inactive`,
  teachers: ADMIN_ROUTES.teachers,
  aralTutors: ADMIN_ROUTES.aralTeachers,
  newSchool: ADMIN_ROUTES.newSchool,
  summaryFacet: (facet) => ADMIN_ROUTES.divisionSummaryFacet(facet),
};

export const DISTRICT_DASHBOARD_LINKS: AdminDashboardLinks = {
  learners: DISTRICT_ROUTES.learners,
  schools: DISTRICT_ROUTES.schools,
  inactiveSchools: `${DISTRICT_ROUTES.schools}?status=inactive`,
  teachers: DISTRICT_ROUTES.teachers,
  aralTutors: DISTRICT_ROUTES.aralTutors,
  newSchool: null,
  summaryFacet: (facet) => DISTRICT_ROUTES.summary(facet),
};
