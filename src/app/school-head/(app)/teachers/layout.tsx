import type { ReactNode } from "react";
import { Users } from "lucide-react";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { SchoolHeadSectionLayout, layoutSchoolId } from "@/components/school-head/section-frame";
import { SchoolHeadTeachersStatGroup } from "@/components/school-head/teachers-stat-group";
import { TeachersHeroSubtitle } from "@/components/school-head/teachers-section";

/**
 * Teachers keeps its hero and stat group here, so switching tabs swaps only
 * the list card instead of reloading the whole page. The tabs sit inside that
 * card, with each tab's page.
 *
 * The stat group needs the school in view. A School Head's comes from the
 * session; a Super Admin's comes from `?schoolId=`, which only the page can
 * read, so the page draws the group for them (`SectionPage` `superAdminTop`).
 */
export default async function TeachersLayout({ children }: { children: ReactNode }) {
  const schoolId = await layoutSchoolId();
  return (
    <SchoolHeadSectionLayout
      hero={
        <SchoolHeadHero
          eyebrow="Staff"
          eyebrowIcon={Users}
          title="Teachers"
          subtitle={<TeachersHeroSubtitle />}
        />
      }
      top={
        schoolId ? (
          <SchoolHeadTeachersStatGroup
            view={{ schoolId, schoolName: null, isSuperAdminView: false }}
          />
        ) : null
      }
    >
      {children}
    </SchoolHeadSectionLayout>
  );
}
