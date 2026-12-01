import {
  SchoolHeadTeachersRosterPage,
  type TeachersRosterSearchParams,
} from "@/components/school-head/teachers-roster";

export const dynamic = "force-dynamic";

/** ARAL tutors: active teachers with a live ARAL learner, plus every Non-DepEd ARAL volunteer. */
export default async function SchoolHeadAralTutorsTab({
  searchParams,
}: {
  searchParams: Promise<TeachersRosterSearchParams>;
}) {
  // Called, not rendered, so the page's element tree is the frame itself.
  return SchoolHeadTeachersRosterPage({ params: await searchParams, tab: "aral" });
}
