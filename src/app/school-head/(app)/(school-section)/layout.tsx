import type { ReactNode } from "react";
import {
  SCHOOL_SECTION_TABS,
  SchoolSectionHero,
  SchoolSectionStatGroups,
} from "@/components/school-head/school-section-frame";
import { SchoolHeadSectionLayout } from "@/components/school-head/section-frame";
import { SectionTabNav } from "@/components/school-head/section-tab-nav";

/**
 * School keeps its hero, stat groups and tabs here, so switching tabs swaps
 * only the tab's content instead of reloading the whole page. This route
 * group holds every School tab (Grade and Section, School Year, End-of-Term
 * Subjects, Kindergarten Checklist) without changing their URLs.
 */
export default function SchoolSectionLayout({ children }: { children: ReactNode }) {
  return (
    <SchoolHeadSectionLayout
      hero={<SchoolSectionHero />}
      top={<SchoolSectionStatGroups />}
      tabs={<SectionTabNav items={SCHOOL_SECTION_TABS} />}
    >
      {children}
    </SchoolHeadSectionLayout>
  );
}
