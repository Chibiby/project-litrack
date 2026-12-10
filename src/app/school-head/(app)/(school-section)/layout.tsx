import { Suspense, type ReactNode } from "react";
import {
  SCHOOL_SECTION_TABS,
  SchoolSectionTabs,
  SchoolSectionHero,
  SchoolSectionStatGroups,
} from "@/components/school-head/school-section-frame";
import { SchoolHeadSectionLayout, layoutSchoolId } from "@/components/school-head/section-frame";
import { SectionTabNav } from "@/components/school-head/section-tab-nav";

/**
 * School keeps its hero, stat groups and tabs here, so switching tabs swaps
 * only the tab's content instead of reloading the whole page. This route
 * group holds every School tab (Grade and Section, School Year, End-of-Term
 * Subjects, Kindergarten Checklist) without changing their URLs.
 *
 * The stat groups need the school in view. A School Head's comes from the
 * session; a Super Admin's comes from `?schoolId=`, which only the page can
 * read, so the page draws the groups for them (`SectionPage` `superAdminTop`).
 */
export default async function SchoolSectionLayout({ children }: { children: ReactNode }) {
  const schoolId = await layoutSchoolId();
  return (
    <SchoolHeadSectionLayout
      hero={<SchoolSectionHero />}
      top={schoolId ? <SchoolSectionStatGroups schoolId={schoolId} /> : null}
      tabs={
        schoolId ? (
          <Suspense fallback={<SectionTabNav items={SCHOOL_SECTION_TABS} />}>
            <SchoolSectionTabs schoolId={schoolId} />
          </Suspense>
        ) : (
          <SectionTabNav items={SCHOOL_SECTION_TABS} />
        )
      }
    >
      {children}
    </SchoolHeadSectionLayout>
  );
}
