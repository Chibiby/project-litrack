"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/confirm-action";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { GradeSectionsPanel } from "@/components/school-head/section-forms";
import { archiveGradeLevel } from "@/lib/actions/school-head";
import { runOptimistic, settleActionResult } from "@/lib/ui/optimistic";
import { ChevronDown, Plus, TriangleAlert } from "lucide-react";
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
};

const TYPE_ORDER = [
  "KINDER", "G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9", "G10", "G11", "G12", "FLOATING",
] as const;

const byGradeOrder = <T extends { type: string }>(a: T, b: T) =>
  TYPE_ORDER.indexOf(a.type as (typeof TYPE_ORDER)[number]) -
  TYPE_ORDER.indexOf(b.type as (typeof TYPE_ORDER)[number]);

type Op = { type: "archive"; gradeId: string };

function gradeLevelsReducer(state: OptimisticState, op: Op): OptimisticState {
  const grade = state.active.find((g) => g.id === op.gradeId);
  if (!grade) return state;
  return {
    active: state.active.filter((g) => g.id !== op.gradeId),
    archived: [...state.archived, { id: grade.id, type: grade.type, pending: true }].sort(
      byGradeOrder
    ),
  };
}

/**
 * One line of the grade list. Every grade the school can run is listed in
 * grade order (owner 2026-12-02): the ones that are on, and after them in the
 * same order the ones that are off — deactivated, or never set up. A grade is
 * off exactly when it has no section; adding one turns it back on.
 */
type GradeRow = {
  type: string;
  /** The live grade, or null when it is off. */
  grade: GradeLevelCard | null;
  /** An existing deactivated grade's id; null for one never set up. */
  archivedId: string | null;
};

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
    { active, archived } satisfies OptimisticState,
    gradeLevelsReducer
  );

  /**
   * The optimistic move happens before the server answers, so a refusal — a
   * grade that still holds learners — snaps the row back where it was and
   * shows the count. The server owns the rule; the interface does not try to
   * predict it by hiding the button.
   */
  const archive = (gradeId: string, label: string) =>
    runOptimistic(startTransition, async () => {
      dispatchOptimistic({ type: "archive", gradeId });
      const fd = new FormData();
      fd.set("gradeLevelId", gradeId);
      await settleActionResult(await archiveGradeLevel(fd), `${label} deactivated`);
    });

  const rows: GradeRow[] = TYPE_ORDER.flatMap((type): GradeRow[] => {
    const grade = optimistic.active.find((g) => g.type === type);
    if (grade) return [{ type, grade, archivedId: null }];
    const off = optimistic.archived.find((g) => g.type === type);
    // FLOATING is system-managed: listed only while it exists and is on.
    if (type === "FLOATING") return [];
    if (off) return [{ type, grade: null, archivedId: off.id }];
    if (inactiveTypes.includes(type)) return [{ type, grade: null, archivedId: null }];
    return [];
  });

  // Grade and Section is a list beside a preview in one card (owner
  // 2026-12-02). The list is an accordion of grades, one open at a time; a
  // grade only opens and closes. What can be picked is a section, or a grade's
  // "Add section" row, and the preview manages what was picked. Grades are
  // keyed by type, which is unique per school.
  const [openType, setOpenType] = useState<string | null | undefined>(undefined);
  const [pick, setPick] = useState<Pick | null>(null);
  const firstRow = rows.find((r) => r.grade) ?? rows[0] ?? null;
  // Before any click the first grade that is on is open; after that, what was clicked.
  const expandedType = openType === undefined ? (firstRow?.type ?? null) : openType;
  const picked = resolvePick(rows, pick, readOnly);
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

  const subRow =
    "h-auto lg:h-auto w-full justify-start gap-2 whitespace-normal rounded-none py-1.5 pl-6 pr-3 text-left text-sm font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

  if (rows.length === 0) return null;

  return (
    <div className="grid min-w-0 overflow-hidden rounded-lg border border-border/60 lg:grid-cols-12">
      <ul
        aria-label="Grades"
        className="min-w-0 divide-y divide-border/60 border-b border-border/60 lg:col-span-4 lg:border-b-0 lg:border-r"
      >
        {rows.map((row) => {
          const { grade } = row;
          const label = GRADE_LEVEL_LABELS[row.type] ?? row.type;
          const isOpen = row.type === expandedType;
          const sectionsId = `${listId}-${row.type}`;
          const isAddPicked = picked?.row.type === row.type && picked.section === null;
          const sectionCount = grade?.sections.length ?? 0;
          const missing = grade?.sections.filter(needsAdviser).length ?? 0;
          return (
            <li key={row.type}>
              <Button
                type="button"
                variant="ghost"
                aria-expanded={isOpen}
                aria-controls={sectionsId}
                onClick={() => setOpenType(isOpen ? null : row.type)}
                className="h-auto lg:h-auto w-full justify-start gap-3 whitespace-normal rounded-none px-3 py-2.5 text-left font-normal transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate text-sm font-medium",
                      !grade && "text-muted-foreground"
                    )}
                  >
                    {label}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {grade
                      ? grade.pendingCreate
                        ? "Activating…"
                        : `${sectionCount} ${sectionCount === 1 ? "section" : "sections"} · ${grade.learnerCount} learners`
                      : "Deactivated · no sections"}
                  </span>
                  {missing > 0 ? (
                    <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-warning-800 dark:text-warning-300">
                      <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
                      {missing} {missing === 1 ? "section has" : "sections have"} no adviser
                    </span>
                  ) : null}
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
                {sectionCount === 0 ? (
                  <li className="py-1.5 pl-6 pr-3 text-xs text-muted-foreground">No sections</li>
                ) : null}
                {grade?.sections.map((sec) => {
                  const isPicked = picked?.section?.id === sec.id;
                  const noAdviser = needsAdviser(sec);
                  return (
                    <li key={sec.id}>
                      <Button
                        type="button"
                        variant="ghost"
                        aria-pressed={isPicked}
                        aria-controls={previewId}
                        onClick={() => choose({ type: row.type, sectionId: sec.id })}
                        className={cn(
                          subRow,
                          isPicked && "font-medium",
                          // Yellow: it has learners but no adviser.
                          noAdviser
                            ? cn(
                                "text-warning-950 hover:text-warning-950 dark:text-warning-100 dark:hover:text-warning-100",
                                isPicked
                                  ? "bg-warning-300 hover:bg-warning-300 dark:bg-warning-400/40"
                                  : "bg-warning-100 hover:bg-warning-200 dark:bg-warning-400/15 dark:hover:bg-warning-400/25"
                              )
                            : isPicked
                              ? "bg-primary/10 text-primary"
                              : "text-foreground/90 hover:bg-muted/50"
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{sec.name}</span>
                        <span
                          className={cn(
                            "shrink-0 text-xs tabular-nums",
                            noAdviser ? "text-inherit" : "text-muted-foreground"
                          )}
                        >
                          {noAdviser ? "No adviser · " : ""}
                          {sec.learnerCount} {sec.learnerCount === 1 ? "learner" : "learners"}
                        </span>
                      </Button>
                    </li>
                  );
                })}
                {!readOnly && !grade?.pendingCreate ? (
                  <li>
                    <Button
                      type="button"
                      variant="ghost"
                      aria-pressed={isAddPicked}
                      aria-controls={previewId}
                      onClick={() => choose({ type: row.type, sectionId: null })}
                      className={cn(
                        subRow,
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
            row={picked.row}
            section={picked.section}
            readOnly={readOnly}
            adviserOptions={adviserOptions}
            pending={pending}
            onArchive={archive}
          />
        ) : (
          <p className="text-sm text-muted-foreground">No grade is running yet.</p>
        )}
      </div>
    </div>
  );
}

/** What the Grade and Section preview shows: a section, or a grade's "Add section". */
type Pick = { type: string; sectionId: string | null };

type Section = GradeLevelCard["sections"][number];

/** A section with learners but no adviser, the same rule as `getAdviserlessSections`. */
function needsAdviser(section: Section): boolean {
  return section.learnerCount > 0 && section.people?.adviser === null;
}

type ResolvedPick = {
  row: GradeRow;
  /** Null means the grade's "Add section" view. */
  section: Section | null;
};

/**
 * The pick, checked against the current rows: a section that is gone falls
 * back to the first grade that is on, showing its first section (or its "Add
 * section" view when it has none). Read-only viewers get no "Add section"
 * view of a grade that is off.
 */
function resolvePick(rows: GradeRow[], pick: Pick | null, readOnly: boolean): ResolvedPick | null {
  const row = pick ? rows.find((r) => r.type === pick.type) : undefined;
  if (row && pick) {
    if (pick.sectionId === null && (row.grade || !readOnly)) return { row, section: null };
    const section = row.grade?.sections.find((sec) => sec.id === pick.sectionId);
    if (section) return { row, section };
  }
  const first = rows.find((r) => r.grade);
  if (!first?.grade) return null;
  return { row: first, section: first.grade.sections[0] ?? null };
}

/**
 * The right side of Grade and Section: one picked section with its controls,
 * or a grade's "Add section" view. For a grade that is on with no section left
 * (it still holds learners), that view also holds Deactivate.
 */
function GradePreview({
  row,
  section,
  readOnly,
  adviserOptions,
  pending,
  onArchive,
}: {
  row: GradeRow;
  section: Section | null;
  readOnly: boolean;
  adviserOptions: AdviserOption[];
  pending: boolean;
  onArchive: (gradeId: string, label: string) => Promise<void>;
}) {
  const { grade } = row;
  const label = GRADE_LEVEL_LABELS[row.type] ?? row.type;
  const gradeLevelId = grade?.id ?? row.archivedId ?? "";
  const manage = {
    gradeLevelId,
    gradeLabel: label,
    gradeType: row.type,
    adviserOptions,
    readOnly,
  };
  if (grade && section) {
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
  const sectionCount = grade?.sections.length ?? 0;
  return (
    <section aria-label={`${label}, add a section`} className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 truncate font-semibold">
          {label}
          <span className="font-normal text-muted-foreground">
            {" "}
            · {readOnly ? "No sections" : "Add a section"}
          </span>
        </h3>
        <Badge variant={grade ? "secondary" : "outline"}>
          {grade ? (grade.pendingCreate ? "Activating…" : "Active") : "Deactivated"}
        </Badge>
      </div>
      {grade ? (
        <p className="text-xs text-muted-foreground">
          {grade.teacherCount} teachers · {grade.learnerCount} learners · {sectionCount}{" "}
          {sectionCount === 1 ? "section" : "sections"}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {label} is deactivated because it has no section. Adding a section turns it on
          {row.archivedId ? ", with any sections that were deactivated along with it" : ""}.
        </p>
      )}
      {!grade?.pendingCreate ? (
        <GradeSectionsPanel
          key={gradeLevelId || row.type}
          gradeLevelId={gradeLevelId}
          gradeType={row.type}
          sections={grade?.sections ?? []}
          addOnly
          readOnly={readOnly}
          manage={manage}
        />
      ) : (
        <p className="text-xs text-muted-foreground">Sections will be available after sync.</p>
      )}
      {grade && !readOnly && !grade.pendingCreate && sectionCount === 0 ? (
        <ConfirmAction
          undo={{ message: "1 grade deactivated" }}
          title={`Deactivate ${label}?`}
          description={`${label} will be hidden from teachers. Adding a section turns it back on. A grade that still holds learners cannot be deactivated.`}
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
