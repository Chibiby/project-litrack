"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { LearnerAvatar } from "@/components/learners/learner-avatar";
import { ReadingBandPill } from "@/components/learners/reading-band-pill";
import { TransferRequestedBadge } from "@/components/learners/transfer-requested-badge";
import { removalDeletionLabel } from "@/components/learners/archive-confirm-copy";
import { GENDER_LABELS, GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import type { LearnerListRow } from "@/components/learners/learner-list-client";

/**
 * The picked learner in the teacher roster's Preview panel (owner request
 * 2026-12-03): who they are, the row's controls, then their reading levels
 * and profile facts. Built from the list row alone, so it needs no extra read.
 */
export function LearnerPreview({
  row,
  advisoryLabel,
  actions,
}: {
  row: LearnerListRow;
  /** "Grade 3 - Atis" when the learner is in one of the teacher's advisories. */
  advisoryLabel: string | null;
  actions: ReactNode;
}) {
  const grade = GRADE_LEVEL_LABELS[row.gradeType] ?? row.gradeType;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <LearnerAvatar id={row.id} fullName={row.fullName} className="size-12 text-base" />
        <div className="min-w-0 space-y-0.5">
          <h2 className="truncate text-base font-semibold" title={row.listingName}>
            {row.listingName}
          </h2>
          <p className="truncate text-sm text-muted-foreground">
            {grade}
            {row.section ? ` · ${row.section.name}` : ""}
          </p>
        </div>
      </div>
      {row.isAralLearner || row.archivedAt || row.pendingTransfer ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {row.isAralLearner ? (
            <span className="inline-flex items-center rounded-full bg-aral-100 px-2.5 py-1 text-xs font-semibold text-aral-strong dark:bg-aral-900/40">
              ARAL
            </span>
          ) : null}
          {row.archivedAt ? (
            <>
              <Badge variant="outline">Removed</Badge>
              <span className="text-xs text-muted-foreground">{removalDeletionLabel(row.archivedAt)}</span>
            </>
          ) : null}
          {row.pendingTransfer ? (
            <TransferRequestedBadge toSectionName={row.pendingTransfer.toSectionName} />
          ) : null}
        </div>
      ) : null}
      {actions}
      <Separator />
      <section className="space-y-2 text-sm">
        <h3 className="font-semibold text-foreground">Reading level</h3>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-muted-foreground">
          <dt>English</dt>
          <dd className="min-w-0">
            <ReadingBandPill profile={row.englishReadingProfile} gradeType={row.gradeType} />
          </dd>
          <dt>Filipino</dt>
          <dd className="min-w-0">
            <ReadingBandPill profile={row.filipinoReadingProfile} gradeType={row.gradeType} />
          </dd>
        </dl>
      </section>
      <Separator />
      <section className="space-y-2 text-sm">
        <h3 className="font-semibold text-foreground">Profile</h3>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-muted-foreground [&_dd]:min-w-0 [&_dd]:break-words [&_dd]:text-foreground">
          <dt>Age</dt>
          <dd className="tabular-nums">{row.age ?? "—"}</dd>
          <dt>Sex</dt>
          <dd>{GENDER_LABELS[row.gender]}</dd>
          <dt>Grade</dt>
          <dd>{grade}</dd>
          <dt>Section</dt>
          <dd>{row.section?.name ?? "—"}</dd>
          <dt>Advisory</dt>
          <dd>{advisoryLabel ?? "Not your advisory"}</dd>
          <dt>ARAL</dt>
          <dd>{row.isAralLearner ? "In the program" : "Not in ARAL"}</dd>
        </dl>
      </section>
    </div>
  );
}
