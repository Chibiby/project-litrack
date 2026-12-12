"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, ChevronDown, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  SearchableSelect,
  type SearchableOption,
} from "@/components/ui/searchable-select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  LlcFeedbackDetails,
  LlcReportDetails,
} from "@/components/terms/llc-report-view";
import { invalidateNavWarm } from "@/components/nav-prefetcher";
import { assignSubjectTeacher } from "@/lib/actions/subject-assignment";
import { GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import {
  llcKey,
  type LlcFeedbackView,
  type LlcReportView,
} from "@/lib/terms/llc";
import { llcCompetencyList } from "@/lib/terms/llc-competencies";
import type { LlcTerm } from "@/lib/terms/llc-load";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import { cn } from "@/lib/utils";

const NO_TEACHER = "__none__";

export type SubjectTeacherOption = { id: string; name: string };

export type AssignableSubject = {
  id: string;
  name: string;
  locked: boolean;
  teacher: SubjectTeacherOption | null;
  /** Keyed by `llcKey(sectionId, term)`. */
  llc: Record<string, LlcReportView>;
  /** The teacher's closing feedback, keyed by term. */
  feedback: Partial<Record<string, LlcFeedbackView>>;
  /** Learners with an End of Terms grade, same key. */
  graded: Record<string, number>;
};

export type SubjectGrade = {
  type: string;
  /** Kindergarten: listed, never opened. */
  locked: boolean;
  sections: { id: string; name: string; learnerCount: number }[];
  subjects: AssignableSubject[];
};

/**
 * Subject Assignment (owner 2026-12-10): Grade and Section's list beside a
 * preview, with each grade's End of Terms subjects in place of its sections.
 * Kindergarten and every subject but English and Filipino are locked.
 */
export function SubjectAssignmentClient({
  grades,
  terms,
  teacherOptions,
  readOnly = false,
}: {
  grades: SubjectGrade[];
  /** Empty when no school year is active. */
  terms: LlcTerm[];
  teacherOptions: SubjectTeacherOption[];
  readOnly?: boolean;
}) {
  const first = grades.find((g) => g.subjects.some((s) => !s.locked)) ?? null;
  const [openType, setOpenType] = useState<string | null>(first?.type ?? null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const listId = useId();
  const previewId = `${listId}-preview`;

  const findPick = (id: string | null) => {
    for (const grade of grades) {
      const subject = grade.subjects.find((s) => s.id === id && !s.locked);
      if (subject) return { grade, subject };
    }
    return null;
  };
  const picked =
    findPick(pickedId) ??
    findPick(first?.subjects.find((s) => !s.locked)?.id ?? null);

  /** The open subjects each teacher already holds, for the picker's hints. */
  const held = new Map<string, string[]>();
  for (const g of grades) {
    for (const s of g.subjects) {
      if (!s.teacher || s.locked) continue;
      const label = `${GRADE_LEVEL_LABELS[g.type] ?? g.type} ${s.name}`;
      held.set(s.teacher.id, [...(held.get(s.teacher.id) ?? []), label]);
    }
  }

  const choose = (id: string) => {
    setPickedId(id);
    // Below lg the preview sits under the whole list, so bring it into view.
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      requestAnimationFrame(() =>
        document
          .getElementById(previewId)
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
    }
  };

  return (
    <div className="grid min-w-0 overflow-hidden rounded-lg border border-border/60 lg:grid-cols-12">
      <ul
        aria-label="Grades"
        className="min-w-0 divide-y divide-border/60 border-b border-border/60 lg:col-span-4 lg:border-b-0 lg:border-r"
      >
        {grades.map((grade) => {
          const label = GRADE_LEVEL_LABELS[grade.type] ?? grade.type;
          const isOpen = grade.type === openType && !grade.locked;
          const subjectsId = `${listId}-${grade.type}`;
          const open = grade.subjects.filter((s) => !s.locked);
          const assigned = open.filter((s) => s.teacher).length;
          return (
            <li key={grade.type}>
              <Button
                type="button"
                variant="ghost"
                disabled={grade.locked}
                aria-expanded={isOpen}
                aria-controls={grade.locked ? undefined : subjectsId}
                onClick={() => setOpenType(isOpen ? null : grade.type)}
                className="h-auto lg:h-auto w-full justify-start gap-3 whitespace-normal rounded-none px-3 py-2.5 text-left font-normal transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {label}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {grade.locked
                      ? "Locked"
                      : open.length === 0
                        ? "No subject to assign"
                        : `${assigned} of ${open.length} assigned`}
                  </span>
                </span>
                {grade.locked ? (
                  <Lock
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                ) : (
                  <ChevronDown
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform duration-base",
                      isOpen && "rotate-180",
                    )}
                  />
                )}
              </Button>
              {grade.locked ? null : (
                <ul
                  id={subjectsId}
                  hidden={!isOpen}
                  aria-label={`${label} subjects`}
                  className="pb-1.5"
                >
                  {grade.subjects.length === 0 ? (
                    <li className="py-1.5 pl-6 pr-3 text-xs text-muted-foreground">
                      No subjects
                    </li>
                  ) : null}
                  {grade.subjects.map((s) => {
                    const isPicked = picked?.subject.id === s.id;
                    return (
                      <li key={s.id}>
                        <Button
                          type="button"
                          variant="ghost"
                          disabled={s.locked}
                          aria-pressed={s.locked ? undefined : isPicked}
                          aria-controls={s.locked ? undefined : previewId}
                          onClick={() => choose(s.id)}
                          className={cn(
                            "h-auto lg:h-auto w-full justify-start gap-2 whitespace-normal rounded-none py-1.5 pl-6 pr-3 text-left text-sm font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                            isPicked
                              ? "bg-primary/10 font-medium text-primary"
                              : "text-foreground/90 hover:bg-muted/50",
                          )}
                        >
                          <span
                            className="min-w-0 flex-1 truncate"
                            title={s.name}
                          >
                            {s.name}
                          </span>
                          {s.locked ? (
                            <>
                              <Lock
                                aria-hidden
                                className="size-3.5 shrink-0 text-muted-foreground"
                              />
                              <span className="sr-only">Locked</span>
                            </>
                          ) : (
                            <span className="max-w-[55%] shrink-0 truncate text-xs text-muted-foreground">
                              {s.teacher?.name ?? "No teacher"}
                            </span>
                          )}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <div id={previewId} className="min-w-0 scroll-mt-24 p-4 lg:col-span-8">
        {picked ? (
          <SubjectPreview
            key={picked.subject.id}
            grade={picked.grade}
            subject={picked.subject}
            terms={terms}
            teacherOptions={teacherOptions}
            held={held}
            readOnly={readOnly}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            No English or Filipino subject yet. Add a grade with a section
            first.
          </p>
        )}
      </div>
    </div>
  );
}

/** The right side: the subject's teacher, then its required reports by section and term. */
function SubjectPreview({
  grade,
  subject,
  terms,
  teacherOptions,
  held,
  readOnly,
}: {
  grade: SubjectGrade;
  subject: AssignableSubject;
  terms: LlcTerm[];
  teacherOptions: SubjectTeacherOption[];
  held: Map<string, string[]>;
  readOnly: boolean;
}) {
  const label = GRADE_LEVEL_LABELS[grade.type] ?? grade.type;
  const [viewing, setViewing] = useState<
    | { kind: "report"; report: LlcReportView; title: string }
    | { kind: "feedback"; feedback: LlcFeedbackView; title: string }
    | null
  >(null);
  const noReports =
    terms.length === 0
      ? "No school year is active yet."
      : grade.sections.length === 0
        ? `${label} has no section yet.`
        : null;

  return (
    <section aria-label={`${label} ${subject.name}`} className="space-y-4">
      <div>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <h3 className="truncate text-lg font-semibold" title={subject.name}>
          {subject.name}
        </h3>
      </div>
      {readOnly ? (
        <p className="text-sm">
          <span className="text-muted-foreground">Teacher:</span>{" "}
          {subject.teacher?.name ?? "No teacher"}
        </p>
      ) : (
        <TeacherControl
          gradeLabel={label}
          subject={subject}
          options={teacherOptions}
          held={held}
        />
      )}
      <div className="space-y-4 sm:rounded-lg sm:border sm:border-border/60 sm:p-3">
        <h4 className="text-sm font-semibold">Required reports</h4>
        {noReports ? (
          <p className="text-sm text-muted-foreground">{noReports}</p>
        ) : (
          <>
            <ReportTable
              title="LLC Report"
              note="Least Learned Competencies, submitted by the subject teacher."
              grade={grade}
              terms={terms}
              footer={(term) => {
                const fb = subject.feedback[term.term];
                if (!fb)
                  return (
                    <NotDone
                      started={term.started}
                      noList={
                        !llcCompetencyList(subject.name, grade.type, term.term)
                      }
                    />
                  );
                return (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1 px-2 text-success-700 dark:text-success-300"
                    aria-label={`View the ${term.label} LLC feedback`}
                    onClick={() =>
                      setViewing({
                        kind: "feedback",
                        feedback: fb,
                        title: `${label} · ${term.label}`,
                      })
                    }
                  >
                    <CheckCircle2 aria-hidden className="size-4" />
                    View
                  </Button>
                );
              }}
              cell={(section, term) => {
                const report = subject.llc[llcKey(section.id, term.term)];
                if (!report)
                  return (
                    <NotDone
                      started={term.started}
                      noList={
                        !llcCompetencyList(subject.name, grade.type, term.term)
                      }
                    />
                  );
                return (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="gap-1 px-2 text-success-700 dark:text-success-300"
                    aria-label={`View the ${term.label} LLC Report of ${section.name}`}
                    onClick={() =>
                      setViewing({
                        kind: "report",
                        report,
                        title: `${label} ${section.name} · ${term.label}`,
                      })
                    }
                  >
                    <CheckCircle2 aria-hidden className="size-4" />
                    View
                  </Button>
                );
              }}
            />
            <ReportTable
              title="End of Terms grades"
              note="Learners graded so far, encoded by each section's adviser."
              grade={grade}
              terms={terms}
              cell={(section, term) => {
                const n = subject.graded[llcKey(section.id, term.term)] ?? 0;
                if (n === 0) return <NotDone started={term.started} />;
                return (
                  <span
                    className={cn(
                      "whitespace-nowrap tabular-nums",
                      n >= section.learnerCount &&
                        "font-medium text-success-700 dark:text-success-300",
                    )}
                  >
                    {n} of {section.learnerCount}
                  </span>
                );
              }}
            />
          </>
        )}
      </div>
      <Dialog
        open={viewing !== null}
        onOpenChange={(o) => !o && setViewing(null)}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-xl overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>
              {subject.name}{" "}
              {viewing?.kind === "feedback" ? "LLC feedback" : "LLC Report"}
            </DialogTitle>
            <DialogDescription>{viewing?.title}</DialogDescription>
          </DialogHeader>
          {viewing?.kind === "report" ? (
            <LlcReportDetails report={viewing.report} />
          ) : null}
          {viewing?.kind === "feedback" ? (
            <LlcFeedbackDetails feedback={viewing.feedback} />
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** No report yet. `noList`: the term has no competency list, so none is owed. */
function NotDone({
  started,
  noList = false,
}: {
  started: boolean;
  noList?: boolean;
}) {
  return (
    <span className="text-xs text-muted-foreground">
      {!started ? "Not started" : noList ? "No list yet" : "Not yet"}
    </span>
  );
}

function ReportTable({
  title,
  note,
  grade,
  terms,
  cell,
  footer,
}: {
  title: string;
  note: string;
  grade: SubjectGrade;
  terms: LlcTerm[];
  cell: (
    section: SubjectGrade["sections"][number],
    term: LlcTerm,
  ) => React.ReactNode;
  /** An extra last row, "Feedback", one cell per term. */
  footer?: (term: LlcTerm) => React.ReactNode;
}) {
  return (
    <section aria-label={title} className="min-w-0 space-y-1.5">
      <div>
        <h5 className="text-sm font-medium">{title}</h5>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
      <Table density="compact">
        <TableHeader>
          <TableRow>
            <TableHead className="px-2">Section</TableHead>
            {terms.map((t) => (
              <TableHead key={t.term} className="px-2 text-center">
                <span className="sm:hidden">
                  {t.label.replace(" Term", "")}
                </span>
                <span className="hidden sm:inline">{t.label}</span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {grade.sections.map((s) => (
            <TableRow key={s.id}>
              <TableCell
                className="max-w-[5.5rem] truncate px-2 font-medium sm:max-w-none"
                title={s.name}
              >
                {s.name}
              </TableCell>
              {terms.map((t) => (
                <TableCell key={t.term} className="px-2 text-center">
                  {cell(s, t)}
                </TableCell>
              ))}
            </TableRow>
          ))}
          {footer ? (
            <TableRow>
              <TableCell className="px-2 font-medium">Feedback</TableCell>
              {terms.map((t) => (
                <TableCell key={t.term} className="px-2 text-center">
                  {footer(t)}
                </TableCell>
              ))}
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </section>
  );
}

function TeacherControl({
  gradeLabel,
  subject,
  options,
  held,
}: {
  gradeLabel: string;
  subject: AssignableSubject;
  options: SubjectTeacherOption[];
  held: Map<string, string[]>;
}) {
  const router = useRouter();
  const id = useId();
  const current = subject.teacher?.id ?? NO_TEACHER;
  const [value, setValue] = useState(current);
  const [pending, startTransition] = useTransition();

  // Keep the picker on the saved teacher after a refresh brings a new one.
  const [prevCurrent, setPrevCurrent] = useState(current);
  if (prevCurrent !== current) {
    setPrevCurrent(current);
    setValue(current);
  }

  const selectOptions: SearchableOption[] = [
    { value: NO_TEACHER, label: "No teacher" },
    // An assigned teacher who can no longer be picked stays visible.
    ...(subject.teacher && !options.some((o) => o.id === subject.teacher!.id)
      ? [
          {
            value: subject.teacher.id,
            label: subject.teacher.name,
            hint: "Inactive",
          },
        ]
      : []),
    ...options.map((o) => ({
      value: o.id,
      label: o.name,
      hint: held.get(o.id)?.join(", ") ?? "No subject yet",
    })),
  ];

  const save = () =>
    startTransition(async () => {
      const res = await callAction(() =>
        assignSubjectTeacher({
          termSubjectId: subject.id,
          teacherId: value === NO_TEACHER ? null : value,
        }),
      );
      if (!res.ok) {
        toastFailure(res);
        return;
      }
      toast.success(
        value === NO_TEACHER
          ? `${gradeLabel} ${subject.name} has no teacher now`
          : `Teacher of ${gradeLabel} ${subject.name} saved`,
      );
      invalidateNavWarm();
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2 rounded-md bg-muted/40 p-3 sm:flex-row sm:items-end">
      <div className="min-w-0 flex-1 space-y-1">
        <Label htmlFor={id} className="text-xs">
          Teacher of {gradeLabel} {subject.name}
        </Label>
        <SearchableSelect
          id={id}
          options={selectOptions}
          value={value}
          onValueChange={setValue}
          placeholder="Choose a teacher"
          searchPlaceholder="Search teachers…"
          emptyMessage="No teacher by that name."
          disabled={pending}
          chevron="down"
        />
      </div>
      <Button
        type="button"
        size="sm"
        disabled={value === current}
        loading={pending}
        loadingText="Saving…"
        onClick={save}
      >
        Save teacher
      </Button>
    </div>
  );
}
