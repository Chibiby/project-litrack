import { Suspense } from "react";
import { ArrowRightLeft } from "lucide-react";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView } from "@/lib/school-head/view";
import {
  countTransferTotals,
  listScopeTransfers,
  parseTransferKind,
  type ScopeTransferRow,
  type TransferKindParam,
  type TransferTotals,
} from "@/lib/transfers/queries";
import type { SchoolHeadView } from "@/lib/school-head/view";
import { SchoolHeadPage, schoolHeadHref } from "@/components/school-head/school-head-page";
import { SchoolHeadHero } from "@/components/school-head/school-head-hero";
import { TransferBoardSkeleton } from "@/components/transfers/transfer-board-skeleton";
import { TransferPanel } from "@/components/transfers/transfer-panel";
import { MarkTransferNoticesRead } from "@/components/transfers/mark-transfer-notices-read";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ schoolId?: string; kind?: string }>;
}

/**
 * This school's totals and history, then the shared transfer board locked to
 * it. Settled apart, so one failed query does not blank the other.
 */
async function SchoolTransferBoard({ view, kindParam }: { view: SchoolHeadView; kindParam: TransferKindParam }) {
  const ids = [view.schoolId];
  const [totalsResult, historyResult] = await Promise.allSettled([countTransferTotals(ids), listScopeTransfers(ids)]);
  if (totalsResult.status === "rejected") console.error("[SchoolHeadTransferPage] failed to count transfers:", totalsResult.reason);
  if (historyResult.status === "rejected") console.error("[SchoolHeadTransferPage] failed to load history:", historyResult.reason);
  const totals: TransferTotals =
    totalsResult.status === "fulfilled" ? totalsResult.value : { total: 0, waiting: 0, accepted: 0, declined: 0 };
  const history: ScopeTransferRow[] = historyResult.status === "fulfilled" ? historyResult.value : [];
  const keepQuery = view.isSuperAdminView ? `schoolId=${encodeURIComponent(view.schoolId)}` : undefined;
  return (
    <TransferPanel
      schoolId={view.schoolId}
      kindParam={kindParam}
      kindHref={(p) => schoolHeadHref(view, `${SCHOOL_HEAD_ROUTES.transfer}?kind=${p}`)}
      board={{
        basePath: SCHOOL_HEAD_ROUTES.transfer,
        schools: [{ id: view.schoolId, name: view.schoolName ?? "This school" }],
        totals,
        history,
        lockedSchool: { keepQuery },
      }}
    />
  );
}

/**
 * Cross-school transfers: send learners, teachers and ARAL volunteers to
 * another school in the division, and accept or decline what others sent.
 */
export default async function SchoolHeadTransferPage({ searchParams }: PageProps) {
  const raw = await searchParams;
  const { view } = await resolveSchoolHeadView(raw.schoolId, SCHOOL_HEAD_ROUTES.transfer);
  const { param } = parseTransferKind(raw.kind);

  return (
    <SchoolHeadPage
      title="Transfer"
      view={view}
      superAdminCaption="can transfer — every change is audited"
      hero={
        <SchoolHeadHero
          eyebrow="Management"
          eyebrowIcon={ArrowRightLeft}
          title="Transfer"
          subtitle="Move people to another school."
        />
      }
    >
      {/* Opening the page answers the bell, in the browser only; a Super Admin's look leaves it alone. */}
      {view.isSuperAdminView ? null : <MarkTransferNoticesRead />}
      <Suspense key={param} fallback={<TransferBoardSkeleton />}>
        <SchoolTransferBoard view={view} kindParam={param} />
      </Suspense>
    </SchoolHeadPage>
  );
}
