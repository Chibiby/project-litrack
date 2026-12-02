"use client";

import {
  KinderChecklistExportControls,
  type KinderChecklistActionResult,
  type KinderChecklistExportResult,
} from "@/components/terms/kinder-checklist-toolbar";
import { PrintableKinderChecklist } from "@/components/terms/printable-kinder-checklist";
import type { KinderChecklistCellState } from "@/components/terms/kinder-checklist-row";
import type { KinderCompetencyKey } from "@/lib/terms/kinder-competencies";
import { exportKinderChecklist } from "@/lib/actions/kinder-competencies";
import { callAction } from "@/lib/ui/call-action";

/** Download Excel and Print for the open learner, for the picker row's right end. */
export function SchoolHeadKinderChecklistExportControls({ learnerId }: { learnerId: string }) {
  return (
    <KinderChecklistExportControls
      onExport={(purpose) =>
        callAction(
          () =>
            exportKinderChecklist({ learnerId, purpose }) as Promise<
              KinderChecklistActionResult<KinderChecklistExportResult>
            >
        )
      }
    />
  );
}

export interface SchoolHeadKinderChecklistPrintableProps {
  learnerName: string;
  schoolName: string;
  advisoryLabel: string;
  schoolYearLabel: string;
  /** The merged 62-entry state from `mergeKinderChecklist`, serialized as entries for the client boundary. */
  entries: readonly (readonly [KinderCompetencyKey, KinderChecklistCellState])[];
}

/**
 * School Head export and print for the read-only Kindergarten checklist, in
 * two parts: the controls sit in the picker row, the print sheet stays outside
 * it (the row is hidden in print). Separate from `KinderChecklistClient`
 * because that one also owns editing state (dirty tracking, save) that this
 * read-only view must never carry. `exportKinderChecklist`'s `SCHOOL_HEAD`
 * branch derives the school and grade/section from the learner itself
 * (session-scoped), so no `advisorySectionId` is sent.
 */
export function SchoolHeadKinderChecklistPrintable({
  learnerName,
  schoolName,
  advisoryLabel,
  schoolYearLabel,
  entries,
}: SchoolHeadKinderChecklistPrintableProps) {
  return (
    <div className="hidden print:block">
      <PrintableKinderChecklist
        schoolName={schoolName}
        learnerName={learnerName}
        advisoryLabel={advisoryLabel}
        schoolYearLabel={schoolYearLabel}
        generatedAt={new Date()}
        states={new Map(entries)}
      />
    </div>
  );
}
