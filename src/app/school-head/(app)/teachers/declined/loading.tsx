import { TeachersListLoading } from "@/components/school-head/teachers-section";

/** The list card only: the Teachers layout keeps the hero and stat group on screen. */
export default function TeachersDeclinedLoading() {
  return <TeachersListLoading rows={3} columns={4} />;
}
