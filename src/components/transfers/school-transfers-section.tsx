import { countTransferTotals, listScopeTransfers, parseTransferKind, type ScopeTransferRow } from "@/lib/transfers/queries";
import { TransferPanel } from "./transfer-panel";

/**
 * The cross-school transfer workspace, shared by the Division Admin and
 * District admin Transfer pages. Unlike a School Head, who only ever acts for
 * their own school, an admin acts for any school in scope: sends, cancels,
 * accepts or declines exactly as that school's head would
 * (`resolveTransferActor` checks the scope again on every action).
 *
 * There is no pick-a-school step any more (owner request 2026-11-27): the page
 * opens on the requested school, or the first one, and the sender is changed
 * in the list's toolbar. Transfer totals for the whole scope sit above the
 * list and the scope's history panel beside them (every school, every kind).
 *
 * `schools` must already be limited to the caller's scope: a `school` param
 * that is not in it falls back to the first school, and is never queried.
 */
export async function SchoolTransfersSection({
  schools,
  schoolParam,
  kindParam,
  basePath,
}: {
  schools: { id: string; name: string }[];
  schoolParam: string;
  kindParam: string | undefined;
  /** The page the sender picker and kind tabs navigate to. */
  basePath: string;
}) {
  const schoolId = schools.some((school) => school.id === schoolParam) ? schoolParam : (schools[0]?.id ?? "");
  const { param } = parseTransferKind(kindParam);
  // Scope-wide, all kinds (owner request 2026-11-27): not limited to the picked school.
  const ids = schools.map((school) => school.id);
  // Settled apart, so one failed query does not blank the other.
  const [totalsResult, historyResult] = await Promise.allSettled([countTransferTotals(ids), listScopeTransfers(ids)]);
  if (totalsResult.status === "rejected") console.error("[SchoolTransfersSection] failed to count transfers:", totalsResult.reason);
  if (historyResult.status === "rejected") console.error("[SchoolTransfersSection] failed to load transfer history:", historyResult.reason);
  const totals = totalsResult.status === "fulfilled" ? totalsResult.value : { total: 0, waiting: 0, accepted: 0, declined: 0 };
  const history: ScopeTransferRow[] = historyResult.status === "fulfilled" ? historyResult.value : [];
  const href = (kind: string) => `${basePath}?school=${encodeURIComponent(schoolId)}&kind=${kind}`;

  return (
    <div className="min-w-0 space-y-4">
      {schoolId ? (
        <TransferPanel schoolId={schoolId} kindParam={param} kindHref={href} board={{ basePath, schools, totals, history }} />
      ) : (
        <p className="rounded-lg border border-border/60 bg-card p-6 text-sm text-muted-foreground">
          There is no active school to transfer from yet.
        </p>
      )}
    </div>
  );
}
