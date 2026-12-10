import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { isDeveloperAdmin } from "@/lib/auth/admin-tier";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { resolveSchoolHeadView } from "@/lib/school-head/view";
import { SchoolHeadPage } from "@/components/school-head/school-head-page";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  CellText,
  NoValue,
} from "@/components/ui/table";
import { ResponsiveTable, StackedList, StackedRow } from "@/components/ui/responsive-table";

/** "YYYY-MM-DD HH:MM:SS" in Manila time — the audit log's shown timestamp. */
function stamp(d: Date): string {
  return formatSchoolTimestamp(d);
}
import { Surface, SurfaceHeader, SurfaceBody } from "@/components/ui/surface";
import { EmptyState } from "@/components/dashboard/empty-state";
import { TableSectionSkeleton } from "@/components/loading";
import { ScrollText } from "lucide-react";
import { addDays, parseLocalDateKey } from "@/lib/date-keys";
import { auditActionLabel, auditActionsMatching, auditResourceLabel } from "@/lib/audit-labels";
import { formatSchoolTimestamp } from "@/lib/format-datetime";
import {
  parseAuditListParams,
  type AuditListParams,
} from "@/lib/validators/audit-list.schema";
import { totalPages } from "@/lib/learners/pagination";
import { LearnerPagination } from "@/components/learners/learner-pagination";
import { AuditFilters } from "@/components/school-head/audit-filters";
import { ListNavigationProvider } from "@/components/nav/list-navigation";
import { ListBusyRegion } from "@/components/loading";
import { listKey } from "@/lib/nav/list-params";
import { TableFloor } from "@/components/ui/table-floor";

export const dynamic = "force-dynamic";

const AUDIT_PAGE_SIZE = 50;

/**
 * Every param `parseAuditListParams` reads — the complete set that changes
 * which audit rows are shown. `schoolId` (Super Admin's view context) is
 * deliberately excluded, same reasoning as the Teachers and ARAL boundaries.
 * `q` is left out too: search runs as you type, and a remount on each search
 * would drop the search box's focus.
 */
export const AUDIT_LIST_KEYS = ["page", "from", "to"] as const;

interface PageProps {
  searchParams: Promise<{
    schoolId?: string;
    q?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}

/**
 * Builds the audit `where` clause. `schoolId` is a top-level field ANDed with
 * everything else, never folded into an `OR` — the single hard rule for this
 * page is that a search term can narrow inside a school, never reach outside
 * it.
 *
 * `AuditLog.userId` carries no `@relation` to `User` (see the comment beside
 * `advisorySectionId` in `schema.prisma`: a back-reference there would make
 * `User`/`Section` a write-order cycle, and `AuditLog.userId` was given the
 * same plain-column treatment for the same reason). So actor-name search
 * can't join through Prisma — it resolves matching users in THIS school
 * first, then narrows the audit rows by that id list. Because the user
 * lookup is already `schoolId`-scoped, the id list itself can never contain
 * another tenant's account, so the audit query's tenancy can't be widened by
 * this indirection.
 */
async function auditWhere(
  schoolId: string,
  list: AuditListParams
): Promise<Prisma.AuditLogWhereInput> {
  const gte = list.from ? parseLocalDateKey(list.from) : undefined;
  const lt = list.to ? addDays(parseLocalDateKey(list.to), 1) : undefined;

  const where: Prisma.AuditLogWhereInput = {
    schoolId,
    ...(gte || lt
      ? { timestamp: { ...(gte ? { gte } : {}), ...(lt ? { lt } : {}) } }
      : {}),
  };

  if (list.q) {
    const actors = await prisma.user.findMany({
      where: { schoolId, fullName: { contains: list.q, mode: "insensitive" } },
      select: { id: true },
    });
    const actorIds = actors.map((a) => a.id);
    where.AND = [
      {
        OR: [
          { userId: { in: actorIds } },
          { action: { contains: list.q, mode: "insensitive" } },
          { action: { in: auditActionsMatching(list.q) } },
        ],
      },
    ];
  }

  return where;
}

async function SchoolAuditTable({
  schoolId,
  schoolIdParam,
  list,
}: {
  schoolId: string;
  schoolIdParam?: string;
  list: AuditListParams;
}) {
  const where = await auditWhere(schoolId, list);
  const totalCount = await prisma.auditLog.count({ where });
  const pages = totalPages(totalCount, AUDIT_PAGE_SIZE);
  const page = Math.min(list.page, pages);

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { timestamp: "desc" },
    skip: (page - 1) * AUDIT_PAGE_SIZE,
    take: AUDIT_PAGE_SIZE,
  });

  const hasFilters = Boolean(list.q || list.from || list.to);
  const filterParams: Record<string, string | undefined> = {
    schoolId: schoolIdParam,
    q: list.q || undefined,
    from: list.from ?? undefined,
    to: list.to ?? undefined,
  };

  return (
    <ListNavigationProvider>
      <Surface as="section">
        <SurfaceHeader className="flex-col items-stretch gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="whitespace-nowrap text-base font-semibold">
            {totalCount} event{totalCount === 1 ? "" : "s"}
          </h2>
          <AuditFilters
            basePath={SCHOOL_HEAD_ROUTES.audit}
            state={{ q: list.q, from: list.from, to: list.to }}
            otherParams={{ schoolId: schoolIdParam }}
          />
        </SurfaceHeader>
        <TableFloor>
          {logs.length === 0 ? (
            <SurfaceBody>
              <EmptyState
                title={hasFilters ? "No events match your filters" : "Nothing audited yet"}
                description={
                  hasFilters
                    ? "Try a different search term or widen the date range."
                    : "Security events in this school will be recorded here."
                }
                icon={ScrollText}
              />
            </SurfaceBody>
          ) : (
            <>
              {/* The table is wider than a phone. It scrolls in its own container so the
                  page body never scrolls sideways. */}
              <ListBusyRegion
                label="audit entries"
                skeleton={
                  <div className="p-2">
                    <TableSectionSkeleton
                      rows={Math.min(logs.length || 10, 10)}
                      columns={4}
                      showToolbar={false}
                    />
                  </div>
                }
              >
                <ResponsiveTable
                  table={
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>When</TableHead>
                          <TableHead>Action</TableHead>
                          <TableHead>Resource</TableHead>
                          <TableHead>ID</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                              {stamp(log.timestamp)}
                            </TableCell>
                            <TableCell className="font-medium">{auditActionLabel(log.action)}</TableCell>
                            <TableCell>{auditResourceLabel(log.resource)}</TableCell>
                            <TableCell className="max-w-[8rem] font-mono text-xs text-muted-foreground">
                              {log.resourceId ? <CellText>{log.resourceId}</CellText> : <NoValue />}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  }
                  stacked={
                    <StackedList aria-label="Audit events">
                      {logs.map((log) => (
                        <StackedRow
                          key={log.id}
                          title={auditActionLabel(log.action)}
                          wrapTitle
                          state={<span>{auditResourceLabel(log.resource)}</span>}
                          meta={<span className="tabular-nums">{stamp(log.timestamp)}</span>}
                          details={[
                            {
                              label: "Resource ID",
                              value: log.resourceId ? (
                                <span className="break-all font-mono text-xs">{log.resourceId}</span>
                              ) : (
                                <NoValue />
                              ),
                            },
                          ]}
                        />
                      ))}
                    </StackedList>
                  }
                />
              </ListBusyRegion>
              <LearnerPagination
                basePath={SCHOOL_HEAD_ROUTES.audit}
                page={page}
                totalPages={pages}
                searchParams={filterParams}
              />
            </>
          )}
        </TableFloor>
      </Surface>
    </ListNavigationProvider>
  );
}

export default async function SchoolAuditPage({ searchParams }: PageProps) {
  const params = await searchParams;
  // Same rule as /admin/audit: the audit log is a Developer Control, so a
  // Division Admin gets the admin 404 here too. Checked before the school view
  // resolves so a refused admin leaves no ADMIN_SCHOOL_VIEW row.
  const actor = await requireUser("SCHOOL_HEAD");
  if (actor.role === "SUPER_ADMIN" && !isDeveloperAdmin(actor)) notFound();
  const { view } = await resolveSchoolHeadView(
    params.schoolId,
    SCHOOL_HEAD_ROUTES.audit
  );
  const list = parseAuditListParams(params);

  return (
    <SchoolHeadPage
      title="Audit history"
      description="The most recent audited actions in your school. Only security events are recorded: sign-in failures, password changes, account approvals and removals, exports and deletions."
      view={view}
    >
      <Suspense
        key={listKey(params, AUDIT_LIST_KEYS)}
        fallback={<TableSectionSkeleton rows={10} columns={4} />}
      >
        <SchoolAuditTable
          schoolId={view.schoolId}
          schoolIdParam={params.schoolId}
          list={list}
        />
      </Suspense>
    </SchoolHeadPage>
  );
}
