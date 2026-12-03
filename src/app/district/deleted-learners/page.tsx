import { UserX } from "lucide-react";
import { requireAdminScope } from "@/lib/auth/district-scope";
import { getDeletedLearners } from "@/lib/learners/deleted-learners";
import { parseRecordsPage, parseRecordsPageSize } from "@/lib/admin/records-pagination";
import { DISTRICT_ROUTES } from "@/lib/routes/district";
import { AppShell } from "@/legacy/components/app-shell";
import { SchoolHeadHero } from "@/legacy/components/school-head/school-head-hero";
import { DeletedLearnersView } from "@/legacy/components/admin/deleted-learners-view";
import { NoDistrictsState } from "@/components/district/no-districts-state";
import { describeScope, hasNoDistricts } from "@/components/district/scope-label";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ school?: string; q?: string; page?: string; perPage?: string; sort?: string }>;
}

export default async function DistrictDeletedLearnersPage({ searchParams }: PageProps) {
  const { user, scope } = await requireAdminScope();
  const { school, q, page, perPage, sort } = await searchParams;
  const pageSize = parseRecordsPageSize(perPage);

  const data = hasNoDistricts(scope)
    ? null
    : await getDeletedLearners({
        scope,
        schoolId: school || undefined,
        q: q?.trim() || undefined,
        page: parseRecordsPage(page),
        pageSize,
        sort,
      });

  return (
    <AppShell
      title="Deleted learners"
      subtitle={describeScope(scope)}
      role={user.role}
      userName={user.fullName || user.email}
      hideTitle
    >
      <div className="mb-6">
        <SchoolHeadHero
          eyebrow="Your schools"
          eyebrowIcon={UserX}
          title="Deleted learners"
          subtitle="Learners a teacher removed more than 30 days ago. Restore one to return them to their school."
          meta={describeScope(scope)}
          variant="compact"
        />
      </div>
      {data ? (
        <DeletedLearnersView
          data={data}
          filters={{ school: school ?? "", q: q ?? "" }}
          showDistrict={scope.kind !== "districts" || scope.districts.length > 1}
          basePath={DISTRICT_ROUTES.deletedLearners}
          pageSize={pageSize}
        />
      ) : (
        <NoDistrictsState />
      )}
    </AppShell>
  );
}
