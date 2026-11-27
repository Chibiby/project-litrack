"use client";

import { useState, type MouseEvent } from "react";
import { ArrowRightLeft, GraduationCap, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminLearnersList, type AdminLearnersListProps } from "@/components/admin/management/admin-learners-list";
import { LearnerFactsPanel } from "@/components/admin/management/learner-facts-panel";
import { TransferLearnersDialog } from "@/components/learners/transfer-learners-dialog";
import { TransferRequestedBadge } from "@/components/learners/transfer-requested-badge";
import type { TransferCandidate, TransferDestination } from "@/components/learners/transfer-eligibility";
import { exportSchoolLearnersList } from "@/lib/actions/scoped-list-export";
import type { LearnerHubRow } from "@/lib/admin/management";
import type { PendingTransfer } from "@/lib/learners/section-transfer-queries";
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
 * beside it holding Transfer, Change grade or Review request. Row checkboxes
 * drive "Transfer selected". Selection covers the current page only.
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
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [transferIds, setTransferIds] = useState<string[] | null>(null);
  const [gradeTarget, setGradeTarget] = useState<ChangeGradeLearner | null>(null);

  const [prevRows, setPrevRows] = useState(rows);
  if (rows !== prevRows) {
    setPrevRows(rows);
    setSelected(new Set());
  }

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
    const pending = pendingByLearner[row.id];
    const floating = row.grade === "FLOATING";
    const transferBlocked = transfersUnavailable || row.archived || floating;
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
            disabled={row.archived}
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
        </div>
        {!pending && transferBlocked ? (
          <span className="text-xs text-muted-foreground">
            {transfersUnavailable
              ? "Transfer is unavailable right now."
              : row.archived
                ? "Removed learners cannot be transferred or moved."
                : "A floating learner moves with Change grade."}
          </span>
        ) : null}
      </div>
    );
  };

  const pickedOnPage = rows.filter((r) => selected.has(r.id)).map((r) => r.id);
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
        selection={transfersUnavailable ? undefined : { selectedIds: selected, onChange: setSelected }}
        bulkActions={
          transfersUnavailable ? (
            unavailableLine
          ) : (
            // Always drawn, so ticking the first box does not push the rows down.
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pickedOnPage.length === 0}
              onClick={() => setTransferIds(pickedOnPage)}
            >
              <ArrowRightLeft className="size-4" aria-hidden />
              Transfer selected{pickedOnPage.length > 0 ? ` (${pickedOnPage.length})` : ""}
            </Button>
          )
        }
      />

      <TransferLearnersDialog
        mode="transfer"
        open={transferIds !== null}
        candidates={candidates}
        destinations={destinations}
        onClose={() => setTransferIds(null)}
        onDone={() => setSelected(new Set())}
      />

      {changeGrade ? (
        <ChangeGradeDialog learner={gradeTarget} options={changeGrade} onClose={() => setGradeTarget(null)} />
      ) : null}
    </>
  );
}
