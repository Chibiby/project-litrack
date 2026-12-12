"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray } from "react-hook-form";
import { toast } from "sonner";
import { CheckCircle2, Plus, Trash2 } from "lucide-react";
import { AppForm, applyFieldErrors, useAppForm } from "@/components/forms/app-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Surface } from "@/components/ui/surface";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  UnsavedChangesDialog,
  useUnsavedChangesPrompt,
} from "@/components/unsaved-changes-dialog";
import { LlcReportDetails } from "@/components/terms/llc-report-view";
import { saveLlcReport } from "@/lib/actions/subject-assignment";
import { MAX_LLC_ITEMS, llcKey, type LlcReportView } from "@/lib/terms/llc";
import { llcCompetencyList, type LlcChecklistGroup } from "@/lib/terms/llc-competencies";
import type { LlcTerm } from "@/lib/terms/llc-load";
import { callAction } from "@/lib/ui/call-action";
import { cn } from "@/lib/utils";
import { toastFailure } from "@/lib/ui/toast-failure";
import { llcFormSchema } from "@/lib/validators/llc.schema";

export type LlcSubject = {
  id: string;
  name: string;
  /** GradeLevelType, e.g. "G2": picks the competency checklist. */
  gradeType: string;
  gradeLabel: string;
  sections: { id: string; name: string; learnerCount: number }[];
  reports: Record<string, LlcReportView>;
};

type Target = {
  subject: LlcSubject;
  section: LlcSubject["sections"][number];
  term: LlcTerm;
  report: LlcReportView | null;
};

type FormValues = {
  tested: string;
  items: { competency: string; correct: string; plan: string }[];
};

const EMPTY_ITEM = { competency: "", correct: "", plan: "" };

const TABS = [
  { key: "english", label: "English" },
  { key: "filipino", label: "Filipino" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const tabOf = (s: LlcSubject): TabKey | null => {
  const name = s.name.trim().toLowerCase();
  return name === "english" || name === "filipino" ? name : null;
};

/** A subject teacher's LLC reports: one card per subject, a button per section and term. */
export function LlcReportsClient({
  subjects,
  terms,
  canEdit,
}: {
  subjects: LlcSubject[];
  terms: LlcTerm[];
  /** False outside the school year's active duration: filed reports can only be read. */
  canEdit: boolean;
}) {
  const [target, setTarget] = useState<Target | null>(null);
  // Opens on the first tab that holds a subject of this teacher.
  const [tab, setTab] = useState<TabKey>(
    () => TABS.find((t) => subjects.some((s) => tabOf(s) === t.key))?.key ?? "english"
  );
  const shown = subjects.filter((s) => tabOf(s) === tab);
  const [dirty, setDirty] = useState(false);
  const { guard, dialogProps } = useUnsavedChangesPrompt(dirty);
  const close = () => {
    setTarget(null);
    setDirty(false);
  };

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Subjects" className="flex border-b border-border/70 px-1 sm:px-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`llc-tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls="llc-tab-panel"
            onClick={() => setTab(t.key)}
            className={cn(
              "-mb-px flex h-11 shrink-0 items-center rounded-none border-b-2 px-2 text-sm transition-colors sm:px-3",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tab === t.key
                ? "border-primary font-medium text-foreground"
                : "border-transparent font-normal text-muted-foreground hover:border-border hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="llc-tab-panel" role="tabpanel" aria-labelledby={`llc-tab-${tab}`} className="space-y-4">
      {shown.length === 0 ? (
        <Surface as="section" className="rounded-2xl p-4">
          <p className="text-sm text-muted-foreground">
            You have no {tab === "english" ? "English" : "Filipino"} class assigned. Your School Head assigns subjects.
          </p>
        </Surface>
      ) : null}
      {shown.map((subject) => (
        <Surface
          key={subject.id}
          as="section"
          aria-label={`${subject.gradeLabel} ${subject.name}`}
          className="rounded-2xl p-4"
        >
          <p className="text-xs font-medium text-muted-foreground">{subject.gradeLabel}</p>
          <h2 className="mb-3 text-lg font-semibold">{subject.name}</h2>
          {subject.sections.length === 0 ? (
            <p className="text-sm text-muted-foreground">{subject.gradeLabel} has no section yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="px-2">Section</TableHead>
                  {terms.map((t) => (
                    <TableHead key={t.term} className="px-2 text-center">
                      <span className="sm:hidden">{t.label.replace(" Term", "")}</span>
                      <span className="hidden sm:inline">{t.label}</span>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {subject.sections.map((section) => (
                  <TableRow key={section.id}>
                    <TableCell
                      className="max-w-[5.5rem] truncate px-2 font-medium sm:max-w-none"
                      title={section.name}
                    >
                      {section.name}
                    </TableCell>
                    {terms.map((term) => (
                      <TableCell key={term.term} className="px-1 text-center">
                        <ReportCell
                          name={`${term.label} LLC Report of ${section.name}`}
                          filed={Boolean(subject.reports[llcKey(section.id, term.term)])}
                          started={term.started}
                          canEdit={canEdit}
                          onOpen={() =>
                            setTarget({
                              subject,
                              section,
                              term,
                              report: subject.reports[llcKey(section.id, term.term)] ?? null,
                            })
                          }
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Surface>
      ))}
      </div>

      <Dialog
        open={target !== null}
        onOpenChange={(o) => {
          if (!o) guard(close);
        }}
      >
        <DialogContent
          className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto p-4 sm:p-6"
          // Focus the dialog, not the first box: leaving an empty, focused
          // "Learners tested" showed its error and shifted the list under the
          // pointer, so the first tick missed.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
        >
          {target ? (
            <>
              <DialogHeader>
                <DialogTitle>{target.subject.name} LLC Report</DialogTitle>
                <DialogDescription>
                  {target.subject.gradeLabel} {target.section.name} · {target.term.label}
                  {canEdit ? ". List the competencies your learners found hardest." : ""}
                </DialogDescription>
              </DialogHeader>
              {canEdit ? (
                <LlcForm target={target} onDirty={() => setDirty(true)} onSaved={close} />
              ) : target.report ? (
                <LlcReportDetails report={target.report} />
              ) : null}
            </>
          ) : null}
          <UnsavedChangesDialog {...dialogProps} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReportCell({
  name,
  filed,
  started,
  canEdit,
  onOpen,
}: {
  name: string;
  filed: boolean;
  started: boolean;
  canEdit: boolean;
  onOpen: () => void;
}) {
  if (filed) {
    return (
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="gap-1 px-2 text-success-700 dark:text-success-300"
        aria-label={`${canEdit ? "Edit" : "View"} the ${name}`}
        onClick={onOpen}
      >
        <CheckCircle2 aria-hidden className="size-4" />
        {canEdit ? "Edit" : "View"}
      </Button>
    );
  }
  if (started && canEdit) {
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="px-2"
        aria-label={`Fill in the ${name}`}
        onClick={onOpen}
      >
        Fill in
      </Button>
    );
  }
  return (
    <span className="text-xs text-muted-foreground">{started ? "Not yet" : "Not started"}</span>
  );
}

function LlcForm({
  target,
  onDirty,
  onSaved,
}: {
  target: Target;
  onDirty: () => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const { subject, section, term, report } = target;
  // First Term of English G2-G3 and Filipino G1-G3 ticks from a list; the rest is typed.
  const list = llcCompetencyList(subject.name, subject.gradeType, term.term);
  const listed = new Set(list?.flatMap((g) => g.items.map((c) => c.label)) ?? []);
  const form = useAppForm<FormValues>({
    schema: llcFormSchema,
    defaultValues: report
      ? {
          tested: String(report.tested),
          items: report.items.map((i) => ({ ...i, correct: String(i.correct) })),
        }
      : {
          tested: section.learnerCount > 0 ? String(section.learnerCount) : "",
          items: list ? [] : [EMPTY_ITEM],
        },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "items" });
  const full = fields.length >= MAX_LLC_ITEMS;
  const itemsError =
    form.formState.errors.items?.message ?? form.formState.errors.items?.root?.message;

  const toggle = (label: string, on: boolean) => {
    if (on) {
      // Stay on the list: ticking several in a row must not jump to the new row.
      if (!full) append({ ...EMPTY_ITEM, competency: label }, { shouldFocus: false });
    } else {
      const i = fields.findIndex((row) => row.competency === label);
      if (i >= 0) remove(i);
    }
    onDirty();
  };

  const submit = async (values: FormValues) => {
    const res = await callAction(() =>
      saveLlcReport({ termSubjectId: subject.id, sectionId: section.id, term: term.term, ...values })
    );
    if (!res.ok) {
      if (!applyFieldErrors(form, res)) toastFailure(res);
      return;
    }
    toast.success(`${subject.name} LLC Report of ${section.name} submitted`);
    onSaved();
    router.refresh();
  };

  return (
    <AppForm form={form} onSubmit={submit} className="space-y-4">
      {/* Any typing makes closing ask first; adding or removing a row does too. */}
      <div className="space-y-4" onInput={onDirty}>
        <FormField
          control={form.control}
          name="tested"
          render={({ field }) => (
            <FormItem className="sm:max-w-[14rem]">
              <FormLabel>Learners tested</FormLabel>
              <FormControl>
                <Input type="number" inputMode="numeric" min={1} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {list ? (
          <CompetencyChecklist
            groups={list}
            ticked={new Set(fields.map((row) => row.competency))}
            full={full}
            onToggle={toggle}
          />
        ) : null}
        {itemsError ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {list ? "Tick at least one competency." : itemsError}
          </p>
        ) : null}
        {list && fields.length > 0 ? (
          <h3 className="text-sm font-semibold">For each ticked competency</h3>
        ) : null}
        <ol className="space-y-3">
          {fields.map((row, i) => (
            <li key={row.id} className="space-y-3 rounded-lg border border-border/60 p-3">
              <div className="flex min-h-9 items-center justify-between gap-2">
                <p className="text-sm font-semibold">Competency {i + 1}</p>
                {fields.length > 1 || list ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    aria-label={`${listed.has(row.competency) ? "Untick" : "Remove"} competency ${i + 1}`}
                    onClick={() => {
                      remove(i);
                      onDirty();
                    }}
                  >
                    <Trash2 aria-hidden className="size-4" />
                    {listed.has(row.competency) ? "Untick" : "Remove"}
                  </Button>
                ) : null}
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
                {listed.has(row.competency) ? (
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Least learned competency</p>
                    <p className="break-words text-sm text-muted-foreground">{row.competency}</p>
                  </div>
                ) : (
                <FormField
                  control={form.control}
                  name={`items.${i}.competency`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Least learned competency</FormLabel>
                      <FormControl>
                        <Textarea rows={2} maxLength={500} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                )}
                <FormField
                  control={form.control}
                  name={`items.${i}.correct`}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Learners who got it</FormLabel>
                      <FormControl>
                        <Input type="number" inputMode="numeric" min={0} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name={`items.${i}.plan`}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Planned help</FormLabel>
                    <FormControl>
                      <Textarea rows={2} maxLength={500} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </li>
          ))}
        </ol>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={full}
          onClick={() => {
            append(EMPTY_ITEM);
            onDirty();
          }}
        >
          <Plus aria-hidden className="size-4" />
          {list ? "Add one not listed" : "Add competency"}
        </Button>
        <Button type="submit" loading={form.formState.isSubmitting} loadingText="Submitting…">
          {report ? "Save changes" : "Submit report"}
        </Button>
      </div>
    </AppForm>
  );
}

/** The grade's competency list, grouped, one box per competency. */
function CompetencyChecklist({
  groups,
  ticked,
  full,
  onToggle,
}: {
  groups: readonly LlcChecklistGroup[];
  ticked: ReadonlySet<string>;
  /** At the item limit: only ticked boxes stay changeable. */
  full: boolean;
  onToggle: (label: string, on: boolean) => void;
}): ReactNode {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold">Tick the least learned competencies</legend>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {ticked.size} of {MAX_LLC_ITEMS} ticked
        {full ? ". Untick one to choose another." : ""}
      </p>
      {groups.map((group) => (
        <div key={group.heading} className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {group.heading}
          </h3>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const label = item.label;
              const on = ticked.has(label);
              return (
                <li key={label}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-md border border-border/60 px-3 py-2 text-sm",
                      "has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5",
                      full && !on && "cursor-not-allowed opacity-60"
                    )}
                  >
                    <Checkbox
                      checked={on}
                      disabled={full && !on}
                      onCheckedChange={(v) => onToggle(label, v === true)}
                      className="mt-0.5"
                    />
                    <span className="min-w-0">
                      {item.text}
                      {item.parts?.length ? (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {item.parts.join(" · ")}
                        </span>
                      ) : null}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </fieldset>
  );
}
