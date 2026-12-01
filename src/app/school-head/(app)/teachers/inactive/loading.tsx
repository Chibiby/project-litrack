import { TeachersListLoading } from "@/components/school-head/teachers-section";

/** The list card only: the Teachers layout keeps the hero and stat group on screen. */
export default function TeachersInactiveLoading() {
  return <TeachersListLoading rows={4} columns={7} />;
}
