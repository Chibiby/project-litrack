"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { ArrowRightLeft, GraduationCap, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminLearnersList, type AdminLearnersListProps } from "@/components/admin/management/admin-learners-list";
import { LearnerFactsPanel } from "@/components/admin/management/learner-facts-panel";
import { LearnerArchiveButton } from "@/components/learners/learner-archive-button";
import { appendRemoval, type LearnerRemoval } from "@/components/learners/remove-learner-dialog";
import { TransferLearnersDialog } from "@/components/learners/transfer-learners-dialog";
import { TransferRequestedBadge } from "@/components/learners/transfer-requested-badge";
import type { TransferCandidate, TransferDestination } from "@/components/learners/transfer-eligibility";
import { invalidateNavWarm } from "@/components/nav-prefetcher";
import { archiveLearner, restoreLearner } from "@/lib/actions/learner";
import { exportSchoolLearnersList } from "@/lib/actions/scoped-list-export";
import type { LearnerHubRow } from "@/lib/admin/management";
import type { PendingTransfer } from "@/lib/learners/section-transfer-queries";
import { callAction } from "@/lib/ui/call-action";
import { runOptimistic, settleActionResult } from "@/lib/ui/optimistic";
import {
  ChangeGradeDialog,
  type ChangeGradeLearner,
  type ChangeGradeOptions,
} from "./change-grade-dialog";
import { READ_ONLY_CAPTION } from "./transfer-requests-panel";

type Props = Pick<AdminLearnersListProps, "rows" | "list" | "basePath" | "filters" | "keepParams" | "clearHref" | "emptyDescription"> & {
  /** Super Admin drill-down: no selection, no actions, no export. */
  readOnly: boolean;
  /** The transfer reads failed: the list still shows, but Transfer is off. */
  transfersUnavailable?: boolean;
  destinations: TransferDestination[];
  /** Waiting request per learner id, for the badge and "Review request". */
  pendingByLearner: Record<string, PendingTransfer>;
  /** Null in a read-only view. */
  changeGrade: ChangeGradeOptions | null;
};

function candidateOf(row: LearnerHubRow, pending: Record<string, PendingTransfer>): TransferCandidate {
  return {
    id: row.id,
    name: row.listingName,
    gradeLevelId: row.gradeLevelId,
    gradeLabel: row.gradeLabel,
    gradeType: row.grade,
    sectionId: row.sectionId,
    archived: row.archived,
    pendingRequest: pending[row.id] !== undefined,
  };
}

/** Jumps to the request in the Transfer requests panel, or to the panel when the row is past its first page. */
function reviewHref(pending: PendingTransfer) {
  return {
    href: `#transfer-request-${pending.requestId}`,
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      if (!document.getElementById(`transfer-request-${pending.requestId}`)) {
        e.preventDefault();
        window.location.hash = "transfer-requests";
        document.getElementById("transfer-requests")?.scrollIntoView();
      }
    },
  };
}

/**
 * The School Head's learners in the division Learners page's shape: tabs,
 * filters and toolbar over the table, and a click on a learner opens a panel
 * beside it holding Transfer, Change grade or Review request, and Remove (or
 * Restore on the Removed tab). No row checkboxes (owner 2026-12-01): a learner
 * is transferred from the panel.
 */
export function SchoolHeadLearnersDirectory({
  readOnly,
  transfersUnavailable = false,
  destinations,
  pendingByLearner,
  changeGrade,
  rows,
  ...list
}: Props) {
  const [transferIds, setTransferIds] = useState<string[] | null>(null);
  const [gradeTarget, setGradeTarget] = useState<ChangeGradeLearner | null>(null);

  const [pendingRemoval, startRemoval] = useTransition();

  /** Rejects (already toasted) on failure, so the dialog stays open for a retry. */
  const changeRemoval = (id: string, removal?: LearnerRemoval) =>
    runOptimistic(startRemoval, async () => {
      const fd = new FormData();
      fd.set("id", id);
      if (removal) appendRemoval(fd, removal);
      const res = await callAction(() => (removal ? archiveLearner(fd) : restoreLearner(fd)));
      await settleActionResult(res, removal ? "Learner removed" : "Learner restored");
      invalidateNavWarm();
    });

  const unavailableLine = transfersUnavailable ? (
    <span role="status" className="text-xs text-destructive">
      Couldn&apos;t load transfer requests. Refresh the page to try again.
    </span>
  ) : null;

  const rowBadge = (row: LearnerHubRow) => {
    const p = pendingByLearner[row.id];
    return p ? <TransferRequestedBadge toSectionName={p.toSectionName} className="mt-1 flex w-fit" /> : null;
  };

  if (readOnly) {
    return (
      <AdminLearnersList
        {...list}
        rows={rows}
        listKey="school-head-learners"
        hideSchool
        panel="facts"
        rowBadge={rowBadge}
        bulkActions={
          <span className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">{READ_ONLY_CAPTION}</span>
            {unavailableLine}
          </span>
        }
      />
    );
  }

  const panelActions = (row: LearnerHubRow) => {
    const removeButton = (
      <LearnerArchiveButton
        learnerId={row.id}
        learnerName={row.fullName}
        isAralLearner={row.isAral}
        archived={row.archived}
        pending={pendingRemoval}
        onArchiveChange={(removal) => changeRemoval(row.id, removal)}
      />
    );
    // Nothing else applies to a removed learner until they are back.
    if (row.archived) return removeButton;

    const pending = pendingByLearner[row.id];
    const floating = row.grade === "FLOATING";
    const transferBlocked = transfersUnavailable || floating;
    return (
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap gap-2">
          {pending ? (
            <Button asChild type="button" size="sm" variant="outline">
              <a {...reviewHref(pending)}>
                <Inbox className="size-4" aria-hidden />
                Review request
              </a>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={transferBlocked}
              onClick={() => setTransferIds([row.id])}
            >
              <ArrowRightLeft className="size-4" aria-hidden />
              Transfer
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setGradeTarget({
                id: row.id,
                name: row.listingName,
                gradeLevelId: row.gradeLevelId,
                gradeLabel: row.gradeLabel,
                floating,
              })
            }
          >
            <GraduationCap className="size-4" aria-hidden />
            Change grade
          </Button>
          {removeButton}
        </div>
        {!pending && transferBlocked ? (
          <span className="text-xs text-muted-foreground">
            {transfersUnavailable
              ? "Transfer is unavailable right now."
              : "A floating learner moves with Change grade."}
          </span>
        ) : null}
      </div>
    );
  };

  const candidates = (transferIds ?? []).flatMap((id) => {
    const row = rows.find((r) => r.id === id);
    return row ? [candidateOf(row, pendingByLearner)] : [];
  });

  return (
    <>
      <AdminLearnersList
        {...list}
        rows={rows}
        listKey="school-head-learners"
        hideSchool
        onExport={exportSchoolLearnersList}
        renderPanel={(row) => <LearnerFactsPanel row={row} showSchool={false} actions={panelActions(row)} />}
        rowBadge={rowBadge}
        bulkActions={unavailableLine ?? undefined}
      />

      <TransferLearnersDialog
        mode="transfer"
        open={transferIds !== null}
        candidates={candidates}
        destinations={destinations}
        onClose={() => setTransferIds(null)}
        onDone={() => setTransferIds(null)}
      />

      {changeGrade ? (
        <ChangeGradeDialog learner={gradeTarget} options={changeGrade} onClose={() => setGradeTarget(null)} />
      ) : null}
    </>
  );
}
