"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, MessageSquareText } from "lucide-react";
import { AppForm, applyFieldErrors, useAppForm } from "@/components/forms/app-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { LlcFeedbackDetails, LlcReportDetails } from "@/components/terms/llc-report-view";
import { PercentSlider } from "@/components/terms/percent-slider";
import { saveLlcFeedback, saveLlcReport } from "@/lib/actions/subject-assignment";
import {
  LLC_FEEDBACK_MAX_WORDS,
  LLC_FEEDBACK_MIN_WORDS,
  countWords,
  llcKey,
  type LlcFeedbackView,
  type LlcReportView,
} from "@/lib/terms/llc";
import { llcCompetencyList, type LlcChecklistGroup } from "@/lib/terms/llc-competencies";
import {
  clearDraft,
  draftsServerVersion,
  draftsVersion,
  feedbackDraftKey,
  readFeedbackDraft,
  readReportDraft,
  reportDraftKey,
  subscribeDrafts,
  writeDraft,
} from "@/lib/terms/llc-draft";
import type { LlcTerm } from "@/lib/terms/llc-load";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import { cn } from "@/lib/utils";
import { llcFeedbackFormSchema } from "@/lib/validators/llc.schema";

export type LlcSubject = {
  id: string;
  name: string;
  /** GradeLevelType, e.g. "G2": picks the competency list. */
  gradeType: string;
  gradeLabel: string;
  sections: { id: string; name: string; learnerCount: number }[];
  reports: Record<string, LlcReportView>;
  /** Closing feedback, keyed by term. */
  feedback: Partial<Record<string, LlcFeedbackView>>;
};

type Target =
  | { kind: "report"; subject: LlcSubject; section: LlcSubject["sections"][number]; term: LlcTerm }
  | { kind: "feedback"; subject: LlcSubject; term: LlcTerm }
  | { kind: "done"; subject: LlcSubject; term: LlcTerm };

const TABS = [
  { key: "english", label: "English" },
  { key: "filipino", label: "Filipino" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const tabOf = (s: LlcSubject): TabKey | null => {
  const name = s.name.trim().toLowerCase();
  return name === "english" || name === "filipino" ? name : null;
};

const listOf = (s: LlcSubject, t: LlcTerm) => llcCompetencyList(s.name, s.gradeType, t.term);

/** Every section of the subject has its report for the term. */
const allFiled = (s: LlcSubject, t: LlcTerm) =>
  s.sections.length > 0 && s.sections.every((sec) => s.reports[llcKey(sec.id, t.term)]);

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
  // Back after a refresh, a lost connection or a closed tab with every section
  // filed but no feedback: ask for it straight away (owner 2026-12-12). Props
  // only, so the server and the first client render agree.
  const [target, setTarget] = useState<Target | null>(() => {
    if (!canEdit) return null;
    for (const s of subjects) {
      for (const t of terms) {
        if (t.started && listOf(s, t) && allFiled(s, t) && !s.feedback[t.term]) {
          return { kind: "feedback", subject: s, term: t };
        }
      }
    }
    return null;
  });
  // Opens on the pending feedback's tab, else the first tab with a subject.
  const [tab, setTab] = useState<TabKey>(
    () =>
      (target ? tabOf(target.subject) : null) ??
      TABS.find((t) => subjects.some((s) => tabOf(s) === t.key))?.key ??
      "english"
  );
  // Report drafts on this device. The server snapshot is 0 (no drafts), so the
  // first render matches the HTML; localStorage is read after hydration.
  const draftVersion = useSyncExternalStore(subscribeDrafts, draftsVersion, draftsServerVersion);
  const drafts = useMemo(() => {
    const keys = new Set<string>();
    if (draftVersion === 0) return keys;
    for (const s of subjects) {
      for (const t of terms) {
        for (const sec of s.sections) {
          const k = reportDraftKey(s.id, sec.id, t.term);
          if (readReportDraft(k)) keys.add(k);
        }
      }
    }
    return keys;
  }, [draftVersion, subjects, terms]);

  const shown = subjects.filter((s) => tabOf(s) === tab);
  const close = () => setTarget(null);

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
              You have no {tab === "english" ? "English" : "Filipino"} class assigned. Your School
              Head assigns subjects.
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
                            draft={drafts.has(reportDraftKey(subject.id, section.id, term.term))}
                            hasList={listOf(subject, term) !== null}
                            started={term.started}
                            canEdit={canEdit}
                            onOpen={() => setTarget({ kind: "report", subject, section, term })}
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="px-2 font-medium">Feedback</TableCell>
                    {terms.map((term) => (
                      <TableCell key={term.term} className="px-1 text-center">
                        <FeedbackCell
                          name={`${term.label} LLC feedback of ${subject.gradeLabel} ${subject.name}`}
                          filed={Boolean(subject.feedback[term.term])}
                          ready={term.started && listOf(subject, term) !== null && allFiled(subject, term)}
                          open={term.started && listOf(subject, term) !== null}
                          canEdit={canEdit}
                          onOpen={() => setTarget({ kind: "feedback", subject, term })}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </Surface>
        ))}
      </div>

      <Dialog
        open={target !== null}
        onOpenChange={(o) => {
          if (!o) close();
        }}
      >
        <DialogContent
          className={cn(
            "max-h-[90dvh] w-[calc(100vw-1.5rem)] overflow-y-auto p-4 sm:p-6",
            target?.kind === "done" ? "max-w-md" : "max-w-2xl"
          )}
          // Focus the dialog, not the first control: a slider grabbing focus
          // would move with the first arrow key the teacher presses.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
        >
          {target?.kind === "report" ? (
            <>
              <DialogHeader>
                <DialogTitle>{target.subject.name} LLC Report</DialogTitle>
                <DialogDescription>
                  {target.subject.gradeLabel} {target.section.name} · {target.term.label}
                </DialogDescription>
              </DialogHeader>
              {canEdit ? (
                <ReportForm
                  target={target}
                  report={target.subject.reports[llcKey(target.section.id, target.term.term)] ?? null}
                  onSaved={(res) => {
                    if (res.sectionsLeft === 0 && !res.feedbackDone) {
                      setTarget({ kind: "feedback", subject: target.subject, term: target.term });
                    } else {
                      close();
                    }
                  }}
                />
              ) : target.subject.reports[llcKey(target.section.id, target.term.term)] ? (
                <LlcReportDetails
                  report={target.subject.reports[llcKey(target.section.id, target.term.term)]!}
                />
              ) : null}
            </>
          ) : target?.kind === "feedback" ? (
            <>
              <DialogHeader>
                <DialogTitle>{target.subject.name} LLC feedback</DialogTitle>
                <DialogDescription>
                  {target.subject.gradeLabel} {target.subject.name} · {target.term.label}. Every
                  section&apos;s report is in.
                  {canEdit ? " Finish with this short feedback." : ""}
                </DialogDescription>
              </DialogHeader>
              {canEdit ? (
                <FeedbackForm
                  target={target}
                  feedback={target.subject.feedback[target.term.term] ?? null}
                  onSaved={(first) =>
                    first
                      ? setTarget({ kind: "done", subject: target.subject, term: target.term })
                      : close()
                  }
                />
              ) : target.subject.feedback[target.term.term] ? (
                <LlcFeedbackDetails feedback={target.subject.feedback[target.term.term]!} />
              ) : null}
            </>
          ) : target?.kind === "done" ? (
            <CompletedNotice target={target} onClose={close} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ReportCell({
  name,
  filed,
  draft,
  hasList,
  started,
  canEdit,
  onOpen,
}: {
  name: string;
  filed: boolean;
  draft: boolean;
  hasList: boolean;
  started: boolean;
  canEdit: boolean;
  onOpen: () => void;
}) {
  if (!started) return <span className="text-xs text-muted-foreground">Not started</span>;
  if (!hasList) {
    return (
      <span className="text-xs text-muted-foreground" title="The competency list for this term is not out yet.">
        No list yet
      </span>
    );
  }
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
  if (!canEdit) return <span className="text-xs text-muted-foreground">Not yet</span>;
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className={cn("px-2", draft && "border-warning-400 text-warning-900 dark:text-warning-200")}
      aria-label={`${draft ? "Continue" : "Fill in"} the ${name}`}
      onClick={onOpen}
    >
      {draft ? "Continue" : "Fill in"}
    </Button>
  );
}

function FeedbackCell({
  name,
  filed,
  ready,
  open,
  canEdit,
  onOpen,
}: {
  name: string;
  filed: boolean;
  /** Every section is filed: the feedback can be given. */
  ready: boolean;
  /** The term has started and has a list. */
  open: boolean;
  canEdit: boolean;
  onOpen: () => void;
}) {
  if (!open) return <span className="text-xs text-muted-foreground">—</span>;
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
  if (!ready || !canEdit) {
    return <span className="text-xs text-muted-foreground">{ready ? "Not yet" : "After sections"}</span>;
  }
  return (
    <Button
      type="button"
      size="sm"
      className="gap-1 px-2"
      aria-label={`Fill in the ${name}`}
      onClick={onOpen}
    >
      <MessageSquareText aria-hidden className="size-4" />
      Fill in
    </Button>
  );
}

function ReportForm({
  target,
  report,
  onSaved,
}: {
  target: Extract<Target, { kind: "report" }>;
  report: LlcReportView | null;
  onSaved: (res: { sectionsLeft: number; feedbackDone: boolean }) => void;
}) {
  const router = useRouter();
  const { subject, section, term } = target;
  const list = useMemo(() => listOf(subject, term) ?? [], [subject, term]);
  const labels = useMemo(() => list.flatMap((g) => g.items.map((c) => c.label)), [list]);
  const draftKey = reportDraftKey(subject.id, section.id, term.term);

  // A draft on this device wins over the filed report: it holds later edits.
  const [restored] = useState(() => readReportDraft(draftKey));
  const [percents, setPercents] = useState<Record<string, number>>(() => {
    const base: Record<string, number> = {};
    for (const item of report?.items ?? []) base[item.competency] = item.percent;
    return { ...base, ...(restored ?? {}) };
  });
  const [saving, setSaving] = useState(false);

  const set = (label: string, value: number) => {
    setPercents((prev) => {
      const next = { ...prev, [label]: value };
      writeDraft(draftKey, { percents: next });
      return next;
    });
  };

  const marked = labels.filter((l) => (percents[l] ?? 0) > 0).length;

  const submit = async () => {
    setSaving(true);
    const res = await callAction(() =>
      saveLlcReport({
        termSubjectId: subject.id,
        sectionId: section.id,
        term: term.term,
        items: labels.map((competency) => ({ competency, percent: percents[competency] ?? 0 })),
      })
    );
    setSaving(false);
    if (!res.ok) {
      toastFailure(res);
      return;
    }
    clearDraft(draftKey);
    toast.success(`${subject.name} LLC Report of ${section.name} submitted`);
    router.refresh();
    onSaved(res);
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p className="text-sm text-muted-foreground">
        Set the percent of learners who did <span className="font-medium text-foreground">not</span>{" "}
        master each competency. Leave it at 0% when every learner mastered it.
      </p>
      {restored ? (
        <p role="status" className="rounded-md bg-primary/5 px-3 py-2 text-xs text-foreground">
          Restored the entries you had not submitted yet on this device.
        </p>
      ) : null}
      <PercentList groups={list} percents={percents} onChange={set} />
      <div className="sticky -bottom-4 -mx-4 -mb-4 flex flex-col gap-2 border-t border-border/60 bg-background/95 px-4 pb-4 pt-3 backdrop-blur-md sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:pb-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {marked} of {labels.length} above 0% · Kept on this device until you submit.
        </p>
        <Button type="submit" loading={saving} loadingText="Submitting…">
          {report ? "Save changes" : "Submit report"}
        </Button>
      </div>
    </form>
  );
}

/** The term's competencies, grouped, one percent slider each. */
function PercentList({
  groups,
  percents,
  onChange,
}: {
  groups: readonly LlcChecklistGroup[];
  percents: Record<string, number>;
  onChange: (label: string, value: number) => void;
}) {
  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.heading} className="space-y-1.5" aria-label={group.heading}>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {group.heading}
          </h3>
          <ul className="space-y-1.5">
            {group.items.map((item) => {
              const value = percents[item.label] ?? 0;
              return (
                <li
                  key={item.label}
                  className={cn(
                    "space-y-1 rounded-md border px-3 py-2 text-sm transition-colors",
                    value > 0 ? "border-warning-300 bg-warning-50/60 dark:bg-warning-950/40" : "border-border/60"
                  )}
                >
                  <p className="min-w-0">
                    {item.text}
                    {item.parts?.length ? (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {item.parts.join(" · ")}
                      </span>
                    ) : null}
                  </p>
                  <PercentSlider label={item.text} value={value} onChange={(v) => onChange(item.label, v)} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

type FeedbackValues = { hardest: string; practices: string };

function FeedbackForm({
  target,
  feedback,
  onSaved,
}: {
  target: Extract<Target, { kind: "feedback" }>;
  feedback: LlcFeedbackView | null;
  /** `first` is true when this completes the term (no feedback before). */
  onSaved: (first: boolean) => void;
}) {
  const router = useRouter();
  const { subject, term } = target;
  const draftKey = feedbackDraftKey(subject.id, term.term);
  const [restored] = useState(() => readFeedbackDraft(draftKey));
  const form = useAppForm<FeedbackValues>({
    schema: llcFeedbackFormSchema,
    defaultValues: restored ?? {
      hardest: feedback?.hardest ?? "",
      practices: feedback?.practices ?? "",
    },
  });

  useEffect(() => {
    const sub = form.watch((values) =>
      writeDraft(draftKey, { hardest: values.hardest ?? "", practices: values.practices ?? "" })
    );
    return () => sub.unsubscribe();
  }, [form, draftKey]);

  const submit = async (values: FeedbackValues) => {
    const res = await callAction(() =>
      saveLlcFeedback({ termSubjectId: subject.id, term: term.term, ...values })
    );
    if (!res.ok) {
      if (!applyFieldErrors(form, res)) toastFailure(res);
      return;
    }
    clearDraft(draftKey);
    if (feedback) toast.success("LLC feedback saved");
    router.refresh();
    onSaved(feedback === null);
  };

  return (
    <AppForm form={form} onSubmit={submit} className="space-y-4">
      {restored ? (
        <p role="status" className="rounded-md bg-primary/5 px-3 py-2 text-xs text-foreground">
          Restored the feedback you had not submitted yet on this device.
        </p>
      ) : null}
      <WordCountField
        form={form}
        name="hardest"
        label="1. Which competencies were hardest for your learners? Explain why."
      />
      <WordCountField
        form={form}
        name="practices"
        label="2. What best practices did you use to resolve these least learned competencies?"
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {LLC_FEEDBACK_MIN_WORDS} to {LLC_FEEDBACK_MAX_WORDS} words each · Kept on this device until
          you submit.
        </p>
        <Button type="submit" loading={form.formState.isSubmitting} loadingText="Submitting…">
          {feedback ? "Save changes" : "Submit feedback"}
        </Button>
      </div>
    </AppForm>
  );
}

function WordCountField({
  form,
  name,
  label,
}: {
  form: ReturnType<typeof useAppForm<FeedbackValues>>;
  name: keyof FeedbackValues;
  label: string;
}) {
  const words = countWords(form.watch(name) ?? "");
  const out = words > 0 && (words < LLC_FEEDBACK_MIN_WORDS || words > LLC_FEEDBACK_MAX_WORDS);
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Textarea rows={4} {...field} />
          </FormControl>
          <p
            className={cn("text-xs tabular-nums", out ? "text-destructive" : "text-muted-foreground")}
            aria-live="polite"
          >
            {words} / {LLC_FEEDBACK_MAX_WORDS} words
          </p>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function CompletedNotice({
  target,
  onClose,
}: {
  target: Extract<Target, { kind: "done" }>;
  onClose: () => void;
}) {
  const n = target.subject.sections.length;
  return (
    <div className="space-y-4 text-center">
      <CheckCircle2 aria-hidden className="mx-auto size-12 text-success-600 dark:text-success-400" />
      <DialogHeader className="items-center text-center sm:text-center">
        <DialogTitle>LLC Report completed</DialogTitle>
        <DialogDescription>
          {target.subject.gradeLabel} {target.subject.name} · {target.term.label}. The{" "}
          {n === 1 ? "section's report" : `${n} sections' reports`} and your feedback are in. Your
          School Head can see them now.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter className="sm:justify-center">
        <Button type="button" onClick={onClose}>
          Done
        </Button>
      </DialogFooter>
    </div>
  );
}
