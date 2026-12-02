"use client";

import type { ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Surface } from "@/components/ui/surface";
import { SearchableSelect, type SearchableOption } from "@/components/ui/searchable-select";

export interface KinderChecklistSchoolHeadSectionOption {
  id: string;
  label: string;
}

export interface KinderChecklistSchoolHeadLearnerOption {
  id: string;
  fullName: string;
}

/**
 * The School Head's read-only checklist picker (spec section 10): a
 * Kindergarten section, then a learner in that section. Query-param driven,
 * same convention as the teacher page's learner selection — never a client
 * state that can drift from the URL a link or a refresh lands on.
 *
 * Changing the section clears any `?learner=` already in the URL, because the
 * previous learner is not guaranteed to belong to the newly chosen section.
 */
export function KinderChecklistSchoolHeadPicker({
  basePath,
  sections,
  learners,
  sectionId,
  learnerId,
  progress,
  actions,
}: {
  basePath: string;
  sections: readonly KinderChecklistSchoolHeadSectionOption[];
  learners: readonly KinderChecklistSchoolHeadLearnerOption[];
  sectionId: string | null;
  learnerId: string | null;
  /** The open learner's rated count, shown inline once a learner is chosen. */
  progress?: { touched: number; total: number; pct: number };
  /** Download and Print, at the row's right end. */
  actions?: ReactNode;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function navigate(next: { section?: string; learner?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.section !== undefined) {
      params.set("section", next.section);
      params.delete("learner");
    }
    if (next.learner !== undefined) {
      params.set("learner", next.learner);
    }
    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  }

  const sectionOptions: SearchableOption[] = sections.map((s) => ({
    value: s.id,
    label: s.label,
  }));
  const learnerOptions: SearchableOption[] = learners.map((l) => ({
    value: l.id,
    label: l.fullName,
  }));

  return (
    <Surface className="flex flex-col gap-3 rounded-lg p-3 sm:flex-row sm:flex-wrap sm:items-end sm:p-4">
      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:max-w-xs">
        <span className="text-xs font-medium text-muted-foreground">Kindergarten section</span>
        <SearchableSelect
          options={sectionOptions}
          value={sectionId ?? ""}
          onValueChange={(value) => navigate({ section: value })}
          placeholder="Select a section…"
          searchPlaceholder="Search sections…"
          emptyMessage="No Kindergarten sections."
          disabled={sections.length === 0}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:max-w-xs">
        <span className="text-xs font-medium text-muted-foreground">Learner</span>
        <SearchableSelect
          options={learnerOptions}
          value={learnerId ?? ""}
          onValueChange={(value) => navigate({ learner: value })}
          placeholder="Select a learner…"
          searchPlaceholder="Search learners…"
          emptyMessage="No learners in this section."
          disabled={!sectionId || learners.length === 0}
        />
      </div>
      {progress ? <ProgressReadout {...progress} /> : null}
      {actions ? <div className="flex shrink-0 sm:ml-auto">{actions}</div> : null}
    </Surface>
  );
}

/** "12 / 62 rated" over a thin bar, sized to sit beside the pickers. */
function ProgressReadout({ touched, total, pct }: { touched: number; total: number; pct: number }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 sm:w-44">
      <span className="text-xs font-medium text-muted-foreground">Progress</span>
      <div className="flex h-11 items-center gap-2.5 lg:h-9">
        <div
          role="progressbar"
          aria-label={`${touched} of ${total} competencies rated`}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-success-500 transition-[width]"
            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
          />
        </div>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
          {touched} / {total}
          <span className="ml-1 font-normal text-muted-foreground">rated</span>
        </span>
      </div>
    </div>
  );
}
