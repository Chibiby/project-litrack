import { Suspense, type ReactNode } from "react";
import {
  ComplianceHero,
  ComplianceStatGroups,
  complianceTabs,
} from "@/components/school-head/monitoring/compliance-frame";
import { SchoolHeadSectionLayout, layoutSchoolId } from "@/components/school-head/section-frame";
import { SectionTabNav } from "@/components/school-head/section-tab-nav";

/** The tabs with their counts; `schoolId` null draws them without. */
async function ComplianceTabNav({ schoolId }: { schoolId: string | null }) {
  return <SectionTabNav items={await complianceTabs(schoolId)} />;
}

/**
 * Compliance keeps its hero, stat groups and tabs here, so switching tabs
 * swaps only the tab's content instead of reloading the whole page. The tab
 * counts and stat groups stream in, so the frame never waits on them. A Super
 * Admin's school comes from `?schoolId=`, which only the page can read, so
 * the page draws their stat groups (`SectionPage` `superAdminTop`).
 */
export default async function ComplianceLayout({ children }: { children: ReactNode }) {
  const schoolId = await layoutSchoolId();
  return (
    <SchoolHeadSectionLayout
      hero={<ComplianceHero />}
      top={schoolId ? <ComplianceStatGroups schoolId={schoolId} /> : null}
      tabs={
        <Suspense fallback={<ComplianceTabNav schoolId={null} />}>
          <ComplianceTabNav schoolId={schoolId} />
        </Suspense>
      }
    >
      {children}
    </SchoolHeadSectionLayout>
  );
}
