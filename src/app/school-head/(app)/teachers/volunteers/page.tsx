import {
  SchoolHeadTeachersRosterPage,
  type TeachersRosterSearchParams,
} from "@/components/school-head/teachers-roster";

export const dynamic = "force-dynamic";

/** Non-DepEd ARAL volunteers among the active teachers. */
export default async function SchoolHeadAralVolunteersTab({
  searchParams,
}: {
  searchParams: Promise<TeachersRosterSearchParams>;
}) {
  // Called, not rendered, so the page's element tree is the frame itself.
  return SchoolHeadTeachersRosterPage({ params: await searchParams, tab: "volunteers" });
}
