"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/confirm-action";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { CreateGradeLevelButton } from "@/components/school-head/create-grade-level-button";
import { GradeSectionsPanel } from "@/components/school-head/section-forms";
import {
  archiveGradeLevel,
  createGradeLevel,
  restoreGradeLevel,
} from "@/lib/actions/school-head";
import {
  runOptimistic,
  settleActionResult,
  tempOptimisticId,
} from "@/lib/ui/optimistic";
import { callAction } from "@/lib/ui/call-action";
import { ToastedError, toastFailure } from "@/lib/ui/toast-failure";
import { isActionFailure } from "@/lib/errors/client";
import { ChevronDown, Plus, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SectionPeople } from "@/lib/school-head/section-people";
import type { AdviserOption } from "@/components/school-head/section-people";

export type GradeLevelCard = {
  id: string;
  type: string;
  teacherCount: number;
  learnerCount: number;
  sections: { id: string; name: string; learnerCount: number; people?: SectionPeople }[];
  /** True while waiting for server revalidation after create. */
  pendingCreate?: boolean;
};

/** A grade that exists but is switched off. Its sections are archived with it. */
export type ArchivedGradeCard = {
  id: string;
  type: string;
  /** True while waiting for server revalidation after archive or restore. */
  pending?: boolean;
};

type OptimisticState = {
  active: GradeLevelCard[];
  archived: ArchivedGradeCard[];
  inactiveTypes: string[];
};

const TYPE_ORDER = [
  "KINDER", "G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9", "G10", "G11", "G12", "FLOATING",
] as const;

const byGradeOrder = <T extends { type: string }>(a: T, b: T) =>
  TYPE_ORDER.indexOf(a.type as (typeof TYPE_ORDER)[number]) -
  TYPE_ORDER.indexOf(b.type as (typeof TYPE_ORDER)[number]);

type Op =
  | { type: "activate"; gradeType: string; tempId: string }
  | { type: "archive"; gradeId: string }
  | { type: "restore"; gradeId: string }
  | { type: "noop" };

function gradeLevelsReducer(state: OptimisticState, op: Op): OptimisticState {
  if (op.type === "activate") {
    if (state.active.some((g) => g.type === op.gradeType)) return state;
    if (!state.inactiveTypes.includes(op.gradeType)) return state;
    return {
      ...state,
      active: [
        ...state.active,
        {
          id: op.tempId,
          type: op.gradeType,
          teacherCount: 0,
          learnerCount: 0,
          sections: [],
          pendingCreate: true,
        },
      ].sort(byGradeOrder),
      inactiveTypes: state.inactiveTypes.filter((t) => t !== op.gradeType),
    };
  }

  if (op.type === "archive") {
    const grade = state.active.find((g) => g.id === op.gradeId);
    if (!grade) return state;
    return {
      ...state,
      active: state.active.filter((g) => g.id !== op.gradeId),
      archived: [...state.archived, { id: grade.id, type: grade.type, pending: true }]
        .sort(byGradeOrder),
    };
  }

  if (op.type === "restore") {
    const grade = state.archived.find((g) => g.id === op.gradeId);
    if (!grade) return state;
    return {
      ...state,
      archived: state.archived.filter((g) => g.id !== op.gradeId),
      // Counts and sections are unknown until the server answers — the card
      // renders as pending rather than claiming zero of each.
      active: [
        ...state.active,
        {
          id: grade.id,
          type: grade.type,
          teacherCount: 0,
          learnerCount: 0,
          sections: [],
          pendingCreate: true,
        },
      ].sort(byGradeOrder),
    };
  }

  return state;
}

export function GradeLevelsClient({
  active,
  archived = [],
  inactiveTypes,
  readOnly = false,
  adviserOptions = [],
}: {
  active: GradeLevelCard[];
  archived?: ArchivedGradeCard[];
  inactiveTypes: string[];
  readOnly?: boolean;
  /** Approved, active teachers who can be made a section's adviser. */
  adviserOptions?: AdviserOption[];
}) {
  const [pending, startTransition] = useTransition();
  const [optimistic, dispatchOptimistic] = useOptimistic(
    { active, archived, inactiveTypes } satisfies OptimisticState,
    gradeLevelsReducer
  );

  const create = (gradeType: string, label: string) =>
    runOptimistic(startTransition, async () => {
      dispatchOptimistic({
        type: "activate",
        gradeType,
        tempId: tempOptimisticId("grade"),
      });
      const fd = new FormData();
      fd.set("type", gradeType);
      const res = await callAction(() => createGradeLevel(fd));
      if (isActionFailure(res)) {
        toastFailure(res);
        throw new ToastedError(res.error);
      }
      toast.success(`${label} created`);
    });

  /**
   * The optimistic move happens before the server answers, so a refusal — a
   * grade that still holds learners — snaps the card back where it was and
   * shows the count. That is the intended shape: the server owns the rule, and
   * the interface does not try to predict it by hiding the button.
   */
  const archive = (gradeId: string, label: string) =>
    runOptimistic(startTransition, async () => {
      dispatchOptimistic({ type: "archive", gradeId });
      const fd = new FormData();
      fd.set("gradeLevelId", gradeId);
      await settleActionResult(await archiveGradeLevel(fd), `${label} deactivated`);
    });

  // Grade and Section is a list beside a preview in one card (owner
  // 2026-12-02). The list is an accordion of grades, one open at a time; a
  // grade only opens and closes. What can be picked is a section, or a grade's
  // "Add section" row, and the preview manages what was picked. Grades are
  // keyed by type, which is unique per school and survives the temp id an
  // optimistic create uses.
  const [openType, setOpenType] = useState<string | null | undefined>(undefined);
  const [pick, setPick] = useState<Pick | null>(null);
  const firstGrade = optimistic.active[0] ?? null;
  // Before any click the first grade is open; after that, what was clicked.
  const expandedType = openType === undefined ? (firstGrade?.type ?? null) : openType;
  const picked = resolvePick(optimistic.active, pick);
  const listId = useId();
  const previewId = `${listId}-preview`;
  const choose = (next: Pick) => {
    setPick(next);
    // Below lg the preview sits under the whole list, so bring it into view.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      requestAnimationFrame(() =>
        document.getElementById(previewId)?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    }
  };

  const restore = (gradeId: string, label: string) =>
    runOptimistic(startTransition, async () => {
      dispatchOptimistic({ type: "restore", gradeId });
      const fd = new FormData();
      fd.set("gradeLevelId", gradeId);
      await settleActionResult(await restoreGradeLevel(fd), `${label} restored`);
    });

  return (
    <div className="space-y-8">
      {optimistic.active.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">Active grades</h2>
          <div className="grid min-w-0 overflow-hidden rounded-lg border border-border/60 lg:grid-cols-12">
            <ul
              aria-label="Active grades"
              className="min-w-0 divide-y divide-border/60 border-b border-border/60 lg:col-span-4 lg:border-b-0 lg:border-r"
            >
              {optimistic.active.map((grade) => {
                const sectionCount = grade.sections.length;
                const label = GRADE_LEVEL_LABELS[grade.type] ?? grade.type;
                const isOpen = grade.type === expandedType;
                const sectionsId = `${listId}-${grade.type}`;
                const isAddPicked = picked?.grade.type === grade.type && picked.section === null;
                return (
                  <li key={grade.type}>
                    <Button
                      type="button"
                      variant="ghost"
                      aria-expanded={isOpen}
                      aria-controls={sectionsId}
                      onClick={() => setOpenType(isOpen ? null : grade.type)}
                      className={cn(
                        "h-auto w-full justify-start gap-3 whitespace-normal rounded-none px-3 py-2.5 text-left font-normal transition-colors hover:bg-muted/50",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{label}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {grade.pendingCreate
                            ? "Activating…"
                            : `${sectionCount} ${sectionCount === 1 ? "section" : "sections"} · ${grade.learnerCount} learners`}
                        </span>
                      </span>
                      <ChevronDown
                        aria-hidden
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform duration-base",
                          isOpen && "rotate-180"
                        )}
                      />
                    </Button>
                    <ul
                      id={sectionsId}
                      hidden={!isOpen}
                      aria-label={`${label} sections`}
                      className="pb-1.5"
                    >
                      {grade.sections.length === 0 ? (
                        <li className="py-1.5 pl-6 pr-3 text-xs text-muted-foreground">
                          No sections yet
                        </li>
                      ) : null}
                      {grade.sections.map((sec) => {
                        const isPicked = picked?.section?.id === sec.id;
                        return (
                          <li key={sec.id}>
                            <Button
                              type="button"
                              variant="ghost"
                              aria-pressed={isPicked}
                              aria-controls={previewId}
                              onClick={() => choose({ type: grade.type, sectionId: sec.id })}
                              className={cn(
                                  "h-auto w-full justify-start gap-2 whitespace-normal rounded-none py-1.5 pl-6 pr-3 text-left text-sm font-normal transition-colors",
                                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                                isPicked
                                  ? "bg-primary/10 font-medium text-primary"
                                  : "text-foreground/90 hover:bg-muted/50"
                              )}
                            >
                              <span className="min-w-0 flex-1 truncate">{sec.name}</span>
                              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                                {sec.learnerCount} {sec.learnerCount === 1 ? "learner" : "learners"}
                              </span>
                            </Button>
                          </li>
                        );
                      })}
                      {!readOnly && !grade.pendingCreate ? (
                        <li>
                          <Button
                            type="button"
                            variant="ghost"
                            aria-pressed={isAddPicked}
                            aria-controls={previewId}
                            onClick={() => choose({ type: grade.type, sectionId: null })}
                            className={cn(
                                  "h-auto w-full justify-start gap-2 whitespace-normal rounded-none py-1.5 pl-6 pr-3 text-left text-sm font-normal transition-colors",
                                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                              isAddPicked
                                ? "bg-primary/10 font-medium text-primary"
                                : "text-primary hover:bg-muted/50"
                            )}
                          >
                            <Plus aria-hidden className="size-4 shrink-0" />
                            Add section
                          </Button>
                        </li>
                      ) : null}
                    </ul>
                  </li>
                );
              })}
            </ul>
            <div id={previewId} className="min-w-0 scroll-mt-24 p-4 lg:col-span-8">
              {picked ? (
                <GradePreview
                  grade={picked.grade}
                  section={picked.section}
                  readOnly={readOnly}
                  adviserOptions={adviserOptions}
                  pending={pending}
                  onArchive={archive}
                />
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {optimistic.archived.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Deactivated grades
          </h2>
          <p className="text-xs text-muted-foreground">
            Hidden from teachers. Restoring one brings back the sections that were
            deactivated with it.
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
            {optimistic.archived.map((grade) => {
              const label = GRADE_LEVEL_LABELS[grade.type] ?? grade.type;
              return (
                <Card key={grade.type} className="border-dashed">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-muted-foreground">
                        {label}
                      </span>
                    </div>
                    {readOnly ? (
                      <p className="text-xs text-muted-foreground">Deactivated</p>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="w-full"
                        loading={pending && grade.pending}
                        loadingText="Restoring…"
                        disabled={pending}
                        onClick={() => {
                          void restore(grade.id, label).catch(() => {
                            /* toast already shown */
                          });
                        }}
                      >
                        <RotateCcw className="h-4 w-4" />
                        Restore
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {optimistic.inactiveTypes.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            {readOnly ? "Not created" : "Create a grade"}
          </h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-5">
            {optimistic.inactiveTypes.map((type) => (
              <Card key={type}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      {GRADE_LEVEL_LABELS[type] ?? type}
                    </span>
                  </div>
                  {readOnly ? (
                    <p className="text-xs text-muted-foreground">Not created</p>
                  ) : (
                    <CreateGradeLevelButton
                      type={type}
                      label={GRADE_LEVEL_LABELS[type] ?? type}
                      pending={pending}
                      onCreate={() => create(type, GRADE_LEVEL_LABELS[type] ?? type)}
                    />
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** What the Grade and Section preview shows: a section, or a grade's "Add section". */
type Pick = { type: string; sectionId: string | null };

type ResolvedPick = {
  grade: GradeLevelCard;
  /** Null means the grade's "Add section" view. */
  section: GradeLevelCard["sections"][number] | null;
};

/**
 * The pick, checked against the current grades: a grade or section that is
 * gone (deactivated, removed) falls back to the first grade's first section,
 * or its "Add section" view when it has none.
 */
function resolvePick(active: GradeLevelCard[], pick: Pick | null): ResolvedPick | null {
  const grade = pick ? active.find((g) => g.type === pick.type) : undefined;
  if (grade && pick) {
    if (pick.sectionId === null) return { grade, section: null };
    const section = grade.sections.find((sec) => sec.id === pick.sectionId);
    if (section) return { grade, section };
  }
  const first = active[0];
  if (!first) return null;
  return { grade: first, section: first.sections[0] ?? null };
}

/**
 * The right side of Grade and Section: one picked section with its controls,
 * or a grade's "Add section" view, which also holds Deactivate.
 */
function GradePreview({
  grade,
  section,
  readOnly,
  adviserOptions,
  pending,
  onArchive,
}: {
  grade: GradeLevelCard;
  section: GradeLevelCard["sections"][number] | null;
  readOnly: boolean;
  adviserOptions: AdviserOption[];
  pending: boolean;
  onArchive: (gradeId: string, label: string) => Promise<void>;
}) {
  const label = GRADE_LEVEL_LABELS[grade.type] ?? grade.type;
  const sectionCount = grade.sections.length;
  const manage = {
    gradeLevelId: grade.id,
    gradeLabel: label,
    gradeType: grade.type,
    adviserOptions,
    readOnly,
  };
  if (section) {
    // The section view carries its own heading (name, grade, Rename, Remove).
    return (
      <GradeSectionsPanel
        key={grade.id}
        gradeLevelId={grade.id}
        sections={grade.sections}
        focusSectionId={section.id}
        readOnly={readOnly}
        manage={manage}
      />
    );
  }
  return (
    <section
      aria-label={`${label}, add a section`}
      className="space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate font-semibold">
          {label}
          <span className="font-normal text-muted-foreground">
            {" "}
            · {readOnly ? "No sections" : "Add a section"}
          </span>
        </h3>
        <Badge variant="secondary">{grade.pendingCreate ? "Activating…" : "Active"}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {grade.teacherCount} teachers · {grade.learnerCount} learners · {sectionCount}{" "}
        {sectionCount === 1 ? "section" : "sections"}
      </p>
      {!grade.pendingCreate ? (
        <GradeSectionsPanel
          key={grade.id}
          gradeLevelId={grade.id}
          sections={grade.sections}
          addOnly
          readOnly={readOnly}
          manage={manage}
        />
      ) : (
        <p className="text-xs text-muted-foreground">Sections will be available after sync.</p>
      )}
      {!readOnly && !grade.pendingCreate ? (
        <ConfirmAction
          undo={{ message: "1 grade deactivated" }}
          title={`Deactivate ${label}?`}
          description={`${label} and its sections will be hidden from teachers. Restore brings them back together. A grade that still holds learners cannot be deactivated.`}
          confirmLabel="Deactivate"
          variant="destructive"
          disabled={pending}
          trigger={
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive"
              disabled={pending}
            >
              Deactivate {label}
            </Button>
          }
          onConfirm={() => onArchive(grade.id, label)}
        />
      ) : null}
    </section>
  );
}
