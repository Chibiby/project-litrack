import {
  SchoolHeadTeachersRosterPage,
  type TeachersRosterSearchParams,
} from "@/components/school-head/teachers-roster";

export { ACTIVE_TEACHERS_LIST_KEYS } from "@/components/school-head/teachers-roster";

export const dynamic = "force-dynamic";

interface TeachersPageProps {
  searchParams: Promise<TeachersRosterSearchParams>;
}

/** All teachers: the whole active roster. */
export default async function TeachersPage({ searchParams }: TeachersPageProps) {
  // Called, not rendered, so the page's element tree is the frame itself.
  return SchoolHeadTeachersRosterPage({ params: await searchParams, tab: "all" });
}
