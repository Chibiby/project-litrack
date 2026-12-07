import { Suspense } from "react";
import { HandHelping } from "lucide-react";
import { requireAdminScope } from "@/lib/auth/district-scope";
import type { AdminScope } from "@/lib/auth/admin-scope";
import {
  aralTeachersTotalPages,
  getAralTeachersPage,
  getAralTeachersSummary,
  parseAralTeachersParams,
  type AralTeacherRow,
  type AralTeachersParams,
  type AralTeachersSearchParams,
  type AralTeachersSummary,
} from "@/lib/admin/aral-teachers";
import { listGradeOptions } from "@/lib/admin/management";
import { districtListContext, type DistrictListContext } from "@/lib/district/management";
import { DISTRICT_ROUTES } from "@/lib/routes/district";
import { listKey } from "@/lib/nav/list-params";
import { AppShell } from "@/components/app-shell";
import { PageSlide } from "@/components/ui/page-slide";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import {
  AralTeachersBodySkeleton,
  AralTeachersCardsSkeleton,
} from "@/components/admin/management/aral-teachers-skeleton";
import { AralTeachersTable } from "@/components/admin/management/aral-teachers-table";
import type { ListFilterField } from "@/components/admin/management/list-filter-bar";
import { districtField, gradeField, schoolField } from "@/components/admin/management/filter-fields";
import { AralTeachersSummaryCards, SummaryUnavailable } from "@/components/admin/management/summary-cards";
import { NoDistrictsState } from "@/components/district/no-districts-state";
import { hasNoDistricts } from "@/components/district/scope-label";

export const dynamic = "force-dynamic";

/** Params that change the rows; `q` left out so typing keeps focus (see `listKey`). */
const LIST_KEYS = ["page", "district", "schoolId", "grade", "sort"] as const;
/** Params the summary cards honour. */
const SUMMARY_KEYS = ["district", "schoolId"] as const;

type Ctx = { scope: AdminScope; list: DistrictListContext };

function filters(ctx: DistrictListContext, params: AralTeachersParams): ListFilterField[] {
  const district = ctx.showDistrictFilter ? [districtField(ctx.districtOptions, ctx.district, ["schoolId"])] : [];
  return [
    ...district,
    schoolField(ctx.schoolOptions, ctx.schoolId),
    {
      ...gradeField(listGradeOptions(), params.grade),
      help: "ARAL tutors with at least one ARAL learner in this grade.",
    },
  ];
}

/** The fenced scope every query receives: `requireAdminScope`'s districts, narrowed by the in-fence filters. */
function tutorScope({ scope, list }: Ctx) {
  return { kind: "admin" as const, scope, district: list.district, schoolId: list.schoolId };
}

async function Cards({ ctx }: { ctx: Ctx }) {
  let summary: AralTeachersSummary;
  try {
    summary = await getAralTeachersSummary(tutorScope(ctx));
  } catch (err) {
    console.error("[DistrictAralTutorsPage] failed to load summary:", err);
    return <SummaryUnavailable what="ARAL tutor" />;
  }
  const school = ctx.list.schoolOptions.find((s) => s.id === ctx.list.schoolId);
  return (
    <AralTeachersSummaryCards
      summary={summary}
      scope={school?.name ?? ctx.list.district ?? "Your schools"}
    />
  );
}

async function Body({ ctx, params }: { ctx: Ctx; params: AralTeachersParams }) {
  let rows: AralTeacherRow[] = [];
  let totalCount = 0;
  let dbAvailable = true;
  try {
    const page = await getAralTeachersPage(tutorScope(ctx), params);
    rows = page.rows;
    totalCount = page.totalCount;
  } catch (err) {
    console.error("[DistrictAralTutorsPage] failed to load tutors:", err);
    dbAvailable = false;
  }
  return (
    <>
      {!dbAvailable ? (
        <p className="mb-4 text-sm text-destructive">
          Could not load ARAL tutors right now. The database may be unavailable.
        </p>
      ) : null}
      <AralTeachersTable
        rows={rows}
        filters={filters(ctx.list, params)}
        sort={params.sort}
        basePath={DISTRICT_ROUTES.aralTutors}
        showSchool
        list={{
          page: params.page,
          pageSize: params.pageSize,
          totalPages: aralTeachersTotalPages(totalCount, params.pageSize),
          totalCount,
          q: params.q,
        }}
      />
    </>
  );
}

/**
 * Every ARAL tutor in the district admin's schools and their learner load, in
 * the division ARAL Tutors page's shape. Read-only; fenced to the admin's
 * districts, and a district or school in the URL only narrows inside that fence.
 */
export default async function DistrictAralTutorsPage({
  searchParams,
}: {
  searchParams: Promise<AralTeachersSearchParams>;
}) {
  const { user, scope } = await requireAdminScope();
  const raw = await searchParams;
  const list = await districtListContext(scope, { district: raw.district, schoolId: raw.schoolId });
  const params = parseAralTeachersParams({ ...raw, district: list.district, schoolId: list.schoolId });
  const ctx: Ctx = { scope, list };

  return (
    <AppShell framed title="ARAL Tutors" role={user.role} userName={user.fullName || user.email} hideTitle>
      <PageSlide side="parent">
        <div className="mb-4">
          <SchoolHeadHero
            eyebrow="Management"
            eyebrowIcon={HandHelping}
            title="ARAL Tutors"
            subtitle="ARAL tutors in your schools and their learner load."
          />
        </div>
        {hasNoDistricts(scope) ? (
          <NoDistrictsState />
        ) : (
          <section aria-label="ARAL tutors" className="min-w-0 space-y-6">
            <Suspense key={listKey(raw, SUMMARY_KEYS)} fallback={<AralTeachersCardsSkeleton />}>
              <Cards ctx={ctx} />
            </Suspense>
            <Suspense key={listKey(raw, LIST_KEYS)} fallback={<AralTeachersBodySkeleton />}>
              <Body ctx={ctx} params={params} />
            </Suspense>
          </section>
        )}
      </PageSlide>
    </AppShell>
  );
}
