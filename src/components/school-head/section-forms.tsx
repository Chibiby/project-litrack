"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmAction } from "@/components/confirm-action";
import {
  createSection,
  createNextLetterSection,
  updateSection,
  deleteSection,
} from "@/lib/actions/section";
import {
  listOptimisticReducer,
  runOptimistic,
  settleActionResult,
  tempOptimisticId,
  type ListOptimisticOp,
} from "@/lib/ui/optimistic";
import { callAction } from "@/lib/ui/call-action";
import { ToastedError, toastFailure } from "@/lib/ui/toast-failure";
import type { SectionPeople } from "@/lib/school-head/section-people";
import type { TransferDestination } from "@/components/learners/transfer-eligibility";
import {
  SectionDetail,
  SectionPeoplePanel,
  type SectionManageContext,
} from "@/components/school-head/section-people";

export function CreateSectionForm({
  grades,
}: {
  grades: { id: string; label: string }[];
}) {
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        startTransition(async () => {
          const res = await callAction(() => createSection(fd));
          if (!res.ok) toastFailure(res);
          else {
            toast.success("Section created");
            form.reset();
          }
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="gradeLevelId">Grade level</Label>
        <select
          id="gradeLevelId"
          name="gradeLevelId"
          required
          disabled={pending}
          className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="">Select grade</option>
          {grades.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="name">Section name</Label>
        <Input
          id="name"
          name="name"
          placeholder="e.g. Mabini"
          required
          maxLength={100}
          autoCapitalize="words"
          disabled={pending}
        />
      </div>
      <Button type="submit" loading={pending} loadingText="Saving…">
        Add section
      </Button>
    </form>
  );
}

type SectionItem = { id: string; name: string; learnerCount: number; people?: SectionPeople };

const removeDescription = (name: string) =>
  `"${name}" will be hidden from teachers, and any adviser assigned to it is unassigned.`;

export function SectionRowActions({
  sectionId,
  name,
  learnerCount = 0,
  pending,
  onRequestRemove,
  onRename,
}: {
  sectionId: string;
  name: string;
  learnerCount?: number;
  pending?: boolean;
  /** When set, the parent owns the confirmation dialog (see `GradeSectionsPanel`). */
  onRequestRemove?: () => void;
  onRename?: (name: string) => void | Promise<void>;
}) {
  const [localPending, startTransition] = useTransition();
  const isPending = Boolean(pending) || localPending;
  const hasLearners = learnerCount > 0;
  const blockedId = useId();

  const runStandaloneUpdate = (fd: FormData) =>
    runOptimistic(startTransition, async () => {
      const res = await updateSection(fd);
      await settleActionResult(res, "Section updated");
    });

  const runStandaloneDelete = () =>
    runOptimistic(startTransition, async () => {
      const fd = new FormData();
      fd.set("sectionId", sectionId);
      const res = await deleteSection(fd);
      await settleActionResult(res, "Section removed");
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form
        className="flex items-center gap-2 max-lg:w-full"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const nextName = String(fd.get("name") ?? "").trim();
          if (onRename) {
            void Promise.resolve(onRename(nextName)).catch(() => {
              /* toast already shown */
            });
            return;
          }
          void runStandaloneUpdate(fd).catch(() => {
            /* toast already shown */
          });
        }}
      >
        <input type="hidden" name="sectionId" value={sectionId} />
        <Input
          name="name"
          defaultValue={name}
          className="w-36 max-lg:w-full max-lg:flex-1 max-lg:min-w-0 max-sm:h-11 lg:h-9"
          maxLength={100}
          autoCapitalize="words"
          disabled={isPending}
          aria-label="Section name"
        />
        <Button
          type="submit"
          size="sm"
          variant="outline"
          loading={isPending}
          loadingText="Saving…"
          className="lg:h-9"
        >
          Rename section
        </Button>
      </form>
      {hasLearners ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-destructive lg:h-9"
            disabled
            aria-describedby={blockedId}
          >
            Remove
          </Button>
          <p id={blockedId} className="text-xs text-muted-foreground">
            Move its {learnerCount} {learnerCount === 1 ? "learner" : "learners"} to
            another section first
          </p>
        </div>
      ) : onRequestRemove ? (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="text-destructive lg:h-9"
          disabled={isPending}
          onClick={onRequestRemove}
        >
          Remove
        </Button>
      ) : (
        <ConfirmAction
          title="Remove this section?"
          description={removeDescription(name)}
          confirmLabel="Remove"
          variant="destructive"
          disabled={isPending}
          trigger={
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive lg:h-9"
              disabled={isPending}
            >
              Remove
            </Button>
          }
          onConfirm={runStandaloneDelete}
        />
      )}
    </div>
  );
}

function nextLetterPreview(names: string[]): string | null {
  const used = new Set(
    names
      .map((n) => n.trim().toUpperCase())
      .filter((n) => /^[A-Z]$/.test(n))
  );
  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i);
    if (!used.has(letter)) return letter;
  }
  return null;
}

export function GradeSectionsPanel({
  gradeLevelId,
  sections,
  readOnly = false,
  manage,
  focusSectionId,
  addOnly = false,
  gradeType,
}: {
  /** Empty for a grade the school never set up; `gradeType` then names it. */
  gradeLevelId: string;
  /**
   * The grade's type. A new section in a grade that is off turns the grade on
   * (owner 2026-12-02), and a grade never set up has no id to send.
   */
  gradeType?: string;
  sections: SectionItem[];
  readOnly?: boolean;
  /**
   * Show only this section, with no add-section controls (the Grade and
   * Section preview of one picked section). Moves still offer every section.
   */
  focusSectionId?: string;
  /** Only the add-section controls, with no list (a grade's "Add section" view). */
  addOnly?: boolean;
  /** Adviser and learner management inside each section's expandable row. */
  manage?: SectionManageContext;
}) {
  const [pending, startTransition] = useTransition();
  // Held here, not in the row: the optimistic removal unmounts the row, which
  // would close a dialog mounted inside it before the server has answered.
  const [removeTarget, setRemoveTarget] = useState<{ id: string; name: string } | null>(null);
  const [optimisticSections, dispatchOptimistic] = useOptimistic(
    sections,
    (state: SectionItem[], op: ListOptimisticOp<SectionItem>) =>
      listOptimisticReducer(state, op)
  );
  const nextLetter = nextLetterPreview(optimisticSections.map((s) => s.name));
  const shownSections = addOnly
    ? []
    : focusSectionId
      ? optimisticSections.filter((s) => s.id === focusSectionId)
      : optimisticSections;

  const deleteRow = (sectionId: string) =>
    runOptimistic(startTransition, async () => {
      dispatchOptimistic({ type: "remove", id: sectionId });
      const fd = new FormData();
      fd.set("sectionId", sectionId);
      const res = await deleteSection(fd);
      await settleActionResult(
        res,
        res.ok && res.gradeDeactivated
          ? `Section removed. ${manage?.gradeLabel ?? "The grade"} has no section left, so it is now deactivated.`
          : "Section removed"
      );
    });

  const renameRow = (sectionId: string, name: string) =>
    runOptimistic(startTransition, async () => {
      if (!name) {
        toast.error("Section name is required");
        throw new ToastedError("Section name is required");
      }
      dispatchOptimistic({ type: "patch", id: sectionId, patch: { name } });
      const fd = new FormData();
      fd.set("sectionId", sectionId);
      fd.set("name", name);
      const res = await updateSection(fd);
      await settleActionResult(res, "Section updated");
    });

  const appendSection = (
    name: string,
    action: (fd: FormData) => Promise<{ ok: true } | { ok: false; error: string }>,
    successMessage: string
  ) =>
    runOptimistic(startTransition, async () => {
      const trimmed = name.trim();
      if (!trimmed) {
        toast.error("Section name is required");
        throw new ToastedError("Section name is required");
      }
      dispatchOptimistic({
        type: "append",
        item: { id: tempOptimisticId("section"), name: trimmed, learnerCount: 0 },
      });
      const fd = new FormData();
      if (gradeLevelId) fd.set("gradeLevelId", gradeLevelId);
      if (gradeType) fd.set("gradeType", gradeType);
      fd.set("name", trimmed);
      const res = await action(fd);
      await settleActionResult(res, successMessage);
    });

  const destinationsFor = (sectionId: string) =>
    optimisticSections
      .filter((d) => d.id !== sectionId && d.people)
      .map((d) => ({
        id: d.id,
        name: d.name,
        gradeLevelId,
        adviser: d.people?.adviser?.usable
          ? { id: d.people.adviser.id, fullName: d.people.adviser.name }
          : null,
      }));

  const removeDialog = (
    <ConfirmAction
      open={removeTarget !== null}
      onOpenChange={(next) => {
        if (!next) setRemoveTarget(null);
      }}
      title="Remove this section?"
      description={
        removeDescription(removeTarget?.name ?? "") +
        (optimisticSections.length === 1
          ? ` It is the last section of ${manage?.gradeLabel ?? "this grade"}, so the grade is deactivated too unless learners without a section remain in it.`
          : "")
      }
      confirmLabel="Remove"
      variant="destructive"
      onConfirm={() => (removeTarget ? deleteRow(removeTarget.id) : undefined)}
    />
  );

  const focused = focusSectionId
    ? optimisticSections.find((s) => s.id === focusSectionId)
    : undefined;
  if (focused) {
    return (
      <>
        {removeDialog}
        <FocusedSection
          key={focused.id}
          section={focused}
          gradeLabel={manage?.gradeLabel}
          readOnly={readOnly}
          pending={pending}
          onRename={(name) => renameRow(focused.id, name)}
          onRequestRemove={() => setRemoveTarget({ id: focused.id, name: focused.name })}
          manage={manage}
          destinations={destinationsFor(focused.id)}
        />
      </>
    );
  }

  return (
    <div className="space-y-3 border-t border-border/60 pt-3">
      <p className="text-xs font-medium text-muted-foreground">
        {addOnly ? "New section" : "Sections"}
      </p>

      {removeDialog}

      {addOnly ? null : shownSections.length === 0 ? (
        <p className="text-xs text-muted-foreground">No sections yet</p>
      ) : (
        <ul className="space-y-2">
          {shownSections.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 px-3 py-2"
            >
              {readOnly ? (
                <span className="text-sm font-medium max-lg:min-w-0 max-lg:break-words">{s.name}</span>
              ) : (
                <CollapsibleSectionRow name={s.name} learnerCount={s.learnerCount}>
                  <SectionRowActions
                    sectionId={s.id}
                    name={s.name}
                    learnerCount={s.learnerCount}
                    pending={pending}
                    onRequestRemove={() => setRemoveTarget({ id: s.id, name: s.name })}
                    onRename={(name) => renameRow(s.id, name)}
                  />
                </CollapsibleSectionRow>
              )}
              {s.people ? (
                <SectionPeoplePanel
                  sectionId={s.id}
                  name={s.name}
                  people={s.people}
                  manage={manage}
                  destinations={destinationsFor(s.id)}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {!readOnly && !focusSectionId ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <form
            className="flex flex-1 flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const name = String(new FormData(form).get("name") ?? "");
              void appendSection(name, createSection, "Section created")
                .then(() => form.reset())
                .catch(() => {
                  /* toast already shown; the typed name stays for a retry */
                });
            }}
          >
            <input type="hidden" name="gradeLevelId" value={gradeLevelId} />
            <div className="min-w-[8rem] flex-1 space-y-1">
              <Label htmlFor={`section-name-${gradeLevelId || gradeType}`} className="text-xs">
                Custom name
              </Label>
              <Input
                id={`section-name-${gradeLevelId || gradeType}`}
                name="name"
                placeholder="e.g. Mabini"
                required
                maxLength={100}
                autoCapitalize="words"
                disabled={pending}
                className="max-sm:h-11 lg:h-9"
              />
            </div>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              loading={pending}
              loadingText="Saving…"
              className="lg:h-9"
            >
              Add
            </Button>
          </form>

          <form
            action={() => {
              if (!nextLetter) return;
              void appendSection(
                nextLetter,
                createNextLetterSection,
                `Section ${nextLetter} created`
              ).catch(() => {
                /* toast already shown */
              });
            }}
          >
            <input type="hidden" name="gradeLevelId" value={gradeLevelId} />
            <Button
              type="submit"
              size="sm"
              disabled={pending || !nextLetter}
              className="lg:h-9"
              title={
                nextLetter
                  ? `Quick-add section ${nextLetter}`
                  : "All letters A–Z are already used"
              }
            >
              {nextLetter ? `Quick-add ${nextLetter}` : "Letters full"}
            </Button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Below `lg`, a section shows its name and learner count with a chevron, and
 * the rename box and Remove open under it, the same expand-to-act pattern as
 * the phone lists. From `lg` the controls are always shown, as before.
 */
function CollapsibleSectionRow({
  name,
  learnerCount,
  children,
}: {
  name: string;
  learnerCount: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="w-full">
      <div className="flex items-center gap-2 lg:hidden">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="text-xs text-muted-foreground">
            {learnerCount} {learnerCount === 1 ? "learner" : "learners"}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`${open ? "Hide" : "Show"} controls for section ${name}`}
          onClick={() => setOpen((o) => !o)}
          className="shrink-0 text-muted-foreground"
        >
          <ChevronDown
            aria-hidden
            className={cn("size-4 transition-transform duration-base", open && "rotate-180")}
          />
        </Button>
      </div>
      {/* `hidden` hides it on a phone until opened; `lg:block` always shows it. */}
      <div id={panelId} hidden={!open} className="mt-2 lg:mt-0 lg:block">
        {children}
      </div>
    </div>
  );
}

/**
 * One picked section (Grade and Section's preview): its name as the heading
 * with Rename and Remove beside it, then who teaches and who is enrolled.
 */
function FocusedSection({
  section,
  gradeLabel,
  readOnly,
  pending,
  onRename,
  onRequestRemove,
  manage,
  destinations,
}: {
  section: SectionItem;
  gradeLabel?: string;
  readOnly: boolean;
  pending: boolean;
  onRename: (name: string) => Promise<void>;
  onRequestRemove: () => void;
  manage?: SectionManageContext;
  destinations: TransferDestination[];
}) {
  const [renaming, setRenaming] = useState(false);
  const hintId = useId();
  const inputId = useId();
  const hasLearners = section.learnerCount > 0;
  return (
    <section aria-label={`Section ${section.name}`} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[10rem] flex-1">
          {gradeLabel ? (
            <p className="text-xs font-medium text-muted-foreground">{gradeLabel}</p>
          ) : null}
          {renaming ? (
            <form
              className="mt-1 flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const next = String(new FormData(e.currentTarget).get("name") ?? "").trim();
                void onRename(next)
                  .then(() => setRenaming(false))
                  .catch(() => {
                    /* toast already shown; the typed name stays for a retry */
                  });
              }}
            >
              <Label htmlFor={inputId} className="sr-only">
                Section name
              </Label>
              <Input
                id={inputId}
                name="name"
                defaultValue={section.name}
                maxLength={100}
                autoCapitalize="words"
                autoFocus
                disabled={pending}
                className="w-48 max-sm:h-11 max-sm:w-full lg:h-9"
                onKeyDown={(e) => {
                  if (e.key === "Escape") setRenaming(false);
                }}
              />
              <Button type="submit" size="sm" loading={pending} loadingText="Saving…" className="lg:h-9">
                Save
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="lg:h-9"
                disabled={pending}
                onClick={() => setRenaming(false)}
              >
                Cancel
              </Button>
            </form>
          ) : (
            <h3 className="truncate text-lg font-semibold" title={section.name}>
              Section {section.name}
            </h3>
          )}
        </div>
        {!readOnly && !renaming ? (
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => setRenaming(true)}
            >
              <Pencil aria-hidden className="size-4" />
              Rename
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive"
              disabled={pending || hasLearners}
              aria-describedby={hasLearners ? hintId : undefined}
              onClick={onRequestRemove}
            >
              <Trash2 aria-hidden className="size-4" />
              Remove
            </Button>
          </div>
        ) : null}
      </div>
      {!readOnly && hasLearners ? (
        <p id={hintId} className="-mt-2 text-xs text-muted-foreground">
          To remove this section, move its {section.learnerCount}{" "}
          {section.learnerCount === 1 ? "learner" : "learners"} to another section first.
        </p>
      ) : null}
      {section.people ? (
        <SectionDetail
          sectionId={section.id}
          name={section.name}
          people={section.people}
          manage={manage}
          destinations={destinations}
        />
      ) : null}
    </section>
  );
}
