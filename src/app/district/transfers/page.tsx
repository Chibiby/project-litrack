import { Suspense } from "react";
import { ArrowRightLeft } from "lucide-react";
import { requireAdminScope } from "@/lib/auth/district-scope";
import type { AdminScope } from "@/lib/auth/admin-scope";
import { resolveScopeSchools } from "@/lib/summary/scope-schools";
import { DISTRICT_ROUTES } from "@/lib/routes/district";
import { AppShell } from "@/components/app-shell";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { Callout } from "@/components/ui/callout";
import { TransferBoardSkeleton } from "@/components/transfers/transfer-board-skeleton";
import { NoDistrictsState } from "@/components/district/no-districts-state";
import { hasNoDistricts } from "@/components/district/scope-label";
import { SchoolTransfersSection } from "@/components/transfers/school-transfers-section";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ school?: string; kind?: string }>;
}

/** The admin's active schools, then the shared transfer workspace. */
async function DistrictSchoolTransfers({
  scope,
  schoolParam,
  kindParam,
}: {
  scope: AdminScope;
  schoolParam: string;
  kindParam: string | undefined;
}) {
  const schools = (await resolveScopeSchools(scope, false)).filter((school) => school.isActive);
  return (
    <SchoolTransfersSection
      schools={schools.map((school) => ({ id: school.id, name: school.name }))}
      schoolParam={schoolParam}
      kindParam={kindParam}
      basePath={DISTRICT_ROUTES.transfers}
    />
  );
}

/**
 * Management → Transfers for a district admin, in the division page's shape:
 * the same request-and-accept workspace, for any school in the admin's
 * districts. The old instant learner move is gone here too, as it went from
 * the division page (c0a850d): every move now goes through the workspace.
 */
export default async function DistrictTransfersPage({ searchParams }: PageProps) {
  const { user, scope } = await requireAdminScope();
  const params = await searchParams;

  return (
    <AppShell framed title="Transfers" role={user.role} userName={user.fullName || user.email} hideTitle>
      <div className="mb-4">
        <SchoolHeadHero
          eyebrow="Operations"
          eyebrowIcon={ArrowRightLeft}
          title="Transfers"
          subtitle="Move people between your schools."
        />
      </div>
      {hasNoDistricts(scope) ? (
        <NoDistrictsState />
      ) : (
        <div className="min-w-0 space-y-4">
          {scope.kind === "districts" ? (
            <Callout variant="info">
              Transfers to or from schools outside your districts are handled by the division office.
            </Callout>
          ) : null}
          <Suspense
            key={`${params.school ?? ""}:${params.kind ?? ""}`}
            fallback={<TransferBoardSkeleton picker />}
          >
            <DistrictSchoolTransfers
              scope={scope}
              schoolParam={params.school?.trim() ?? ""}
              kindParam={params.kind}
            />
          </Suspense>
        </div>
      )}
    </AppShell>
  );
}
