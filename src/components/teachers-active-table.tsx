"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  CellText,
  NoValue,
  RowActions,
} from "@/components/ui/table";
import { ResponsiveTable, StackedList, StackedRow } from "@/components/ui/responsive-table";
import { ConfirmAction } from "@/components/confirm-action";
import { UserAvatar } from "@/components/user-avatar";
import {
  clearRejectedTeacher,
  removeTeacher,
  setTeacherActive,
} from "@/lib/actions/school-head";
import { setTeacherAdvisorySection } from "@/lib/actions/teacher";
import { removeUserAvatar } from "@/lib/actions/avatar";
import { advisoryCapFor, advisoryCapReason } from "@/lib/teachers/advisory-limits";
import { FLOATING_CHIP_LABEL, UNASSIGNED_CHIP_LABEL } from "@/lib/teachers/floating-copy";
import { removalAdvisoryNote, deactivatedToast, deactivateDescription } from "@/lib/teachers/removal-copy";
import {
  resyncOverrides,
  signaturesFor,
  visibleRows,
  type RowSignatures,
} from "@/lib/teachers/row-resync";
import { TeacherRoleDialog } from "@/components/school-head/teacher-role-dialog";
import type {
  TeacherAdvisoryFilter,
  TeacherListFilter,
  TeacherListSort,
} from "@/lib/teachers/pagination";
import {
  ADVISORY_FILTERS,
  ADVISORY_FILTER_LABELS,
  TEACHER_TYPE_FILTERS,
  TEACHER_TYPE_FILTER_LABELS,
  type TeacherTypeFilter,
} from "@/lib/teachers/teacher-filters";
import type { SortOption } from "@/lib/sort/registry";
import { X } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { designationLabel } from "@/lib/validators/profile.schema";
import { runOptimistic, settleActionResult } from "@/lib/ui/optimistic";
import { callAction } from "@/lib/ui/call-action";
import { ToastedError, toastFailure } from "@/lib/ui/toast-failure";
import { ListNavigationProvider } from "@/components/nav/list-navigation";
import { ListBusyRegion, TableSectionSkeleton } from "@/components/loading";
import { ListLayout } from "@/components/admin/management/list-layout";
import { ListFilterBar, type ListFilterField } from "@/components/admin/management/list-filter-bar";
import { ListPager } from "@/components/admin/management/list-pager";
import {
  ListTable,
  ListToolbarControls,
  useListHiddenColumns,
  type ListColumn,
} from "@/components/admin/management/list-toolbar";

export type TeacherGradeFacetOption = {
  id: string;
  label: string;
  sections: { id: string; name: string }[];
};

export type TeachersListPagination = {
  page: number;
  /** Rows per page this load used (the toolbar's rows-per-page choice). */
  pageSize: number;
  /** The list's default rows per page, so the toolbar knows when to drop `size`. */
  defaultPageSize: number;
  totalPages: number;
  totalCount: number;
  q: string;
  filter: TeacherListFilter;
  /** The advisory kind; optional so older callers default to all. */
  advisory?: TeacherAdvisoryFilter;
  /** Validated GradeLevel id, "" for all grades. */
  grade?: string;
  /** Validated Section id, "" for all sections. */
  section?: string;
  /** This school's grades that have sections, for the Grade/Section facets. */
  gradeOptions?: TeacherGradeFacetOption[];
  /**
   * The teacher types this tab offers; empty hides the Teacher type filter.
   * Omitted means every type. A tab never offers a filter it already answers.
   */
  typeOptions?: readonly TeacherTypeFilter[];
  /** False hides the Advisory filter (Non-DepEd ARAL volunteers never advise). */
  advisoryFacet?: boolean;
  basePath: string;
  searchParams: Record<string, string | undefined>;
  /**
   * "Sort by" for this table. Optional so `list` stays a safe superset —
   * `inactive/page.tsx` renders `TeachersInactiveTable` with no `list` at all
   * and must keep compiling untouched.
   */
  sort?: TeacherListSort;
  sortOptions?: readonly SortOption<TeacherListSort>[];
};

export type ActiveTeacherRow = {
  id: string;
  fullName: string;
  email: string;
  avatarPath: string | null;
  profileCompleted: boolean;
  approvedAt: string | null;
  /**
   * Surname-first display name ("Lastname, Firstname Middlename"), built from
   * the separate name columns by `formatListingNameFromRecord` — never by
   * parsing `fullName` apart. `fullName` stays on the row for search, avatar
   * initials and every other caller that already depends on its shape.
   */
  listingName: string;
  /** Advisory learners — removal leaves them with no adviser; it does not block. */
  learnerCount: number;
  /** Learners whose designated ARAL tutor this is — blocks removal while > 0. */
  aralLearnerCount: number;
  /**
   * `TeacherProfile.designation` / `.advisoryMode`. Both `null` when the teacher
   * has no profile yet — the row then shows "Hasn't finished profiling" instead
   * of the "Edit role" button, since there is nothing yet to edit.
   */
  designation: string | null;
  /** `MULTI_GRADE` is the stored value for what the UI calls multi-advisory. */
  advisoryMode: "DEFAULT" | "FLOATING" | "MULTI_GRADE" | null;
  /**
   * The sections this teacher advises, grade derived from each, ordered by grade
   * then name. Empty when they advise none — one shape rather than a nullable
   * list, so nothing has to handle both. Archived sections are already gone.
   *
   * A teacher sets their first themselves in profiling, and a School Head can change it
   * here afterwards — see `setTeacherAdvisorySection`.
   */
  assignments: {
    sectionId: string;
    gradeName: string;
    sectionName: string;
  }[];
};

/**
 * The sections a School Head may assign, grouped by grade so the picker can use
 * `<optgroup>` instead of one flat list of every section in the school.
 *
 * Sections already held by another teacher are included rather than filtered
 * out, carrying `adviserName` so the option can say who holds it. Hiding them
 * would leave a School Head hunting for a section that simply is not in the
 * list; showing them named explains itself, and the server still refuses the
 * save.
 */
export type AdvisoryGradeOption = {
  gradeLabel: string;
  sections: {
    id: string;
    name: string;
    adviserId: string | null;
    adviserName: string | null;
  }[];
};

export type DeclinedTeacherRow = {
  id: string;
  fullName: string;
  email: string;
  rejectedAt: string | null;
};

export type RemovedTeacherRow = {
  id: string;
  fullName: string;
  /** The address they signed in with, or null when removal did not keep it. */
  email: string | null;
  removedAt: string;
};

/**
 * The School Head's advisory picker for one teacher.
 *
 * A native `<select>` rather than the shadcn `Select`, matching the in-table
 * picker in `aral-teacher-table.tsx`: `<optgroup>` groups the sections by grade
 * for free, and a native control inside a table row stays keyboard- and
 * screen-reader-navigable without a popover fighting the row for space.
 */
/**
 * The advisory picker's content, shared by the desktop table cell and the
 * below-`lg` list row so both drive the same handlers rather than each
 * re-implementing the chips/select. `idPrefix` keeps the native `<select>`'s
 * `id` unique between the two — both can be mounted at once (the
 * `ResponsiveTable` container query picks which one shows), and a duplicate `id` would break the
 * `<Label htmlFor>` pairing for whichever one lost the collision.
 */
function AdvisoryPicker({
  row,
  held,
  options,
  saving,
  disabled,
  onChange,
  idPrefix = "advisory-add",
}: {
  row: ActiveTeacherRow;
  /** Section ids this teacher advises, optimistic overrides already applied. */
  held: string[];
  options: AdvisoryGradeOption[];
  saving: boolean;
  disabled: boolean;
  onChange: (
    row: ActiveTeacherRow,
    sectionId: string,
    op: "add" | "remove"
  ) => void;
  idPrefix?: string;
}) {
  const selectId = `${idPrefix}-${row.id}`;
  const cap = advisoryCapFor(row.designation, row.advisoryMode);

  // A Volunteer or a Floating teacher advises no section at all — no picker to
  // offer, only the reason there isn't one.
  if (cap === 0) {
    return (
      <span className="text-sm text-muted-foreground">
        {advisoryCapReason(row.designation, row.advisoryMode)}
      </span>
    );
  }

  // No grade has a section, so there is nothing to offer. Saying so beats a
  // dropdown with nothing in it.
  if (options.length === 0) {
    return <span className="text-sm text-muted-foreground">No sections yet</span>;
  }

  // Names for the chips, including one just added optimistically — the row this
  // component was given still describes the server state until the refresh
  // lands, so the label has to come from the option list instead.
  const labelById = new Map<string, string>();
  for (const grade of options) {
    for (const section of grade.sections) {
      labelById.set(section.id, `${grade.gradeLabel} · ${section.name}`);
    }
  }

  const atCap = held.length >= cap;
  // §5: FLOATING is a School Head's explicit choice; a teacher who merely holds
  // no section yet (still one-advisory or multi-advisory) is Unassigned instead.
  const zeroChipLabel =
    row.advisoryMode === "FLOATING" ? FLOATING_CHIP_LABEL : UNASSIGNED_CHIP_LABEL;

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {held.map((sectionId) => (
          <span
            key={sectionId}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 py-0.5 pl-2 pr-1 text-xs"
          >
            {labelById.get(sectionId) ?? "Section"}
            {/*
              Sized down from the primitive's 44px floor, the same carve-out
              3b62b17 left for dense controls: `cn` merges className last, so a
              component that sets its own height wins. A chip inside a table row
              cannot carry a 44px hit area without the row swallowing the table.
            */}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative size-7 shrink-0 rounded-full p-0 text-muted-foreground hover:text-destructive sm:size-7 lg:size-6 max-lg:after:absolute max-lg:after:-inset-x-2 max-lg:after:-inset-y-[3px] max-lg:after:content-['']"
              disabled={disabled}
              aria-label={`Remove ${labelById.get(sectionId) ?? "section"} from ${row.fullName}`}
              onClick={() => onChange(row, sectionId, "remove")}
            >
              <X className="size-3.5" aria-hidden />
            </Button>
          </span>
        ))}
        {held.length === 0 ? (
          // §5: a chip, not a blank. A teacher who advises nothing is FLOATING,
          // which is a real state a School Head decides — clearing the last
          // section sets it, adding one clears it. A blank cell read as missing
          // data and left nobody sure whether an assignment had failed to save.
          <span className="inline-flex items-center rounded-full border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground">
            {zeroChipLabel}
          </span>
        ) : null}
      </div>

      <Label htmlFor={selectId} className="sr-only">
        Add an advisory section for {row.fullName}
      </Label>
      <select
        id={selectId}
        className="mt-1.5 h-9 w-full min-w-48 rounded-md border border-input bg-background px-2 text-sm disabled:opacity-50 max-lg:h-11"
        value=""
        disabled={disabled || atCap}
        onChange={(e) => {
          if (e.target.value) onChange(row, e.target.value, "add");
        }}
      >
        <option value="">
          {atCap
            ? advisoryCapReason(row.designation, row.advisoryMode)
            : held.length > 0
              ? "Add another section…"
              : "Assign a section…"}
        </option>
        {options.map((grade) => (
          <optgroup key={grade.gradeLabel} label={grade.gradeLabel}>
            {grade.sections
              // Already theirs: the chip above is how it comes off again.
              .filter((s) => !held.includes(s.id))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {/* Named, not hidden: the server refuses an occupied section, so
                      the option has to say whose it is or the refusal is a riddle. */}
                  {!s.adviserId
                    ? `${s.name} — Unassigned`
                    : s.adviserId !== row.id
                      ? `${s.name} — ${s.adviserName || "taken"}`
                      : s.name}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      {saving ? <p className="mt-1 text-xs text-muted-foreground">Saving…</p> : null}
    </>
  );
}

type TeacherManageActionsProps = {
  row: ActiveTeacherRow;
  mode: "active" | "inactive";
  /** Which of this row's actions is in flight, or `null` when the row is idle. */
  busy: "setActive" | "remove" | "removePhoto" | null;
  onSetActive: (row: ActiveTeacherRow, isActive: boolean) => Promise<void>;
  onRemove: (row: ActiveTeacherRow) => Promise<void>;
  onRemovePhoto: (row: ActiveTeacherRow) => Promise<void>;
};

/**
 * The row's action buttons, shared by the desktop table cell and the
 * below-`lg` list row. `size="sm"` alone already carries the primitive's 44px
 * touch floor below `lg` and its 36px `h-9` from `lg` up (`button.tsx`), so no
 * local override is needed to keep the 640–1023px tablet band at a full
 * height — only the `lg` collapse to `h-9` needs restating here.
 */
/** ARAL load and profiling state, on a phone row's always-visible line. */
function TeacherStatusBadges({ row }: { row: ActiveTeacherRow }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {row.aralLearnerCount > 0 ? (
        <Badge variant="outline" className={BLUE_BADGE}>
          {row.aralLearnerCount} ARAL learner{row.aralLearnerCount === 1 ? "" : "s"}
        </Badge>
      ) : null}
      {row.profileCompleted ? (
        <Badge variant="outline" className={BLUE_BADGE}>Profiled</Badge>
      ) : (
        <Badge variant="outline" className="border-warning-300 text-warning-800 dark:text-warning-300">
          Awaiting profiling
        </Badge>
      )}
    </div>
  );
}

function TeacherManageButtons({
  row,
  mode,
  busy,
  onSetActive,
  onRemove,
  onRemovePhoto,
}: TeacherManageActionsProps) {
  // The server blocks removal only while the teacher is someone's designated
  // ARAL tutor. Mirror it here so the button explains itself instead of
  // failing on click. Advisory learners do not block: removal releases them.
  const blockedReason =
    row.aralLearnerCount > 0
      ? `${row.fullName} is the ARAL tutor for ${row.aralLearnerCount} learner(s). Designate another ARAL tutor for them first.`
      : null;

  const removeDescription = [
    `${row.fullName} will be removed and their login deleted so the email can be used to register again. Historical records are kept.`,
    removalAdvisoryNote(row),
  ]
    .filter(Boolean)
    .join(" ");

  // This row's other action is locked while one is running; every *other* row
  // stays live, so one slow request no longer freezes the whole table.
  const rowBusy = busy !== null;

  return (
    <>
      {mode === "active" ? (
        <ConfirmAction
          undo={{ message: `Deactivating ${row.fullName}…`, undone: `${row.fullName} stays active` }}
          title="Deactivate teacher?"
          description={deactivateDescription(row)}
          confirmLabel="Deactivate"
          variant="destructive"
          disabled={rowBusy}
          trigger={
            <Button
              size="sm"
              variant="outline"
              className="lg:h-9"
              loading={busy === "setActive"}
              loadingText="Deactivating…"
              disabled={rowBusy}
            >
              Deactivate
            </Button>
          }
          onConfirm={() => onSetActive(row, false)}
        />
      ) : (
        <ConfirmAction
          undo={{ message: `Reactivating ${row.fullName}…`, undone: `${row.fullName} stays inactive` }}
          title="Reactivate teacher?"
          description={`${row.fullName} will be able to sign in again.`}
          confirmLabel="Reactivate"
          variant="default"
          disabled={rowBusy}
          trigger={
            <Button
              size="sm"
              variant="outline"
              className="lg:h-9"
              loading={busy === "setActive"}
              loadingText="Reactivating…"
              disabled={rowBusy}
            >
              Reactivate
            </Button>
          }
          onConfirm={() => onSetActive(row, true)}
        />
      )}
      {row.avatarPath ? (
        <ConfirmAction
          undo={{ message: `Deleting ${row.fullName}'s photo…`, undone: "The photo was kept" }}
          title="Delete profile photo permanently?"
          description={`${row.fullName}'s current photo will be deleted and cannot be recovered. They can upload a new one from Settings → Profile.`}
          confirmLabel="Delete permanently"
          variant="destructive"
          disabled={rowBusy}
          trigger={
            <Button
              size="sm"
              variant="outline"
              className="lg:h-9"
              loading={busy === "removePhoto"}
              loadingText="Deleting…"
              disabled={rowBusy}
            >
              Delete photo
            </Button>
          }
          onConfirm={() => onRemovePhoto(row)}
        />
      ) : null}
      <ConfirmAction
        undo={{ message: `Removing ${row.fullName}…`, undone: `${row.fullName} was kept` }}
        title="Remove teacher?"
        description={blockedReason ?? removeDescription}
        confirmLabel="Remove"
        variant="destructive"
        disabled={blockedReason !== null || rowBusy}
        trigger={
          <Button
            size="sm"
            variant="ghost"
            className="lg:h-9 text-destructive"
            loading={busy === "remove"}
            loadingText="Removing…"
            disabled={blockedReason !== null || rowBusy}
            title="Remove teacher"
          >
            Remove
          </Button>
        }
        onConfirm={() => onRemove(row)}
      />
      {blockedReason ? (
        <p className="block w-full basis-full text-xs text-muted-foreground">
          {blockedReason}
        </p>
      ) : null}
    </>
  );
}

/** The teacher's advisory sections as text, or the Floating/Unassigned chip label. */
function AdvisoryText({ row }: { row: ActiveTeacherRow }) {
  if (row.assignments.length > 0) {
    return (
      <CellText>
        {row.assignments.map((a) => `${a.gradeName} · ${a.sectionName}`).join(", ")}
      </CellText>
    );
  }
  return (
    <span className="text-muted-foreground">
      {row.advisoryMode === "FLOATING" ? FLOATING_CHIP_LABEL : UNASSIGNED_CHIP_LABEL}
    </span>
  );
}

function ProfileBadge({ row }: { row: ActiveTeacherRow }) {
  return row.profileCompleted ? (
    <Badge variant="outline" className={BLUE_BADGE}>Profiled</Badge>
  ) : (
    <Badge variant="outline" className="border-warning-300 text-warning-800 dark:text-warning-300">
      Awaiting profiling
    </Badge>
  );
}

/** One labelled fact in the Preview panel. */
function PreviewFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

/**
 * The picked teacher in the Preview panel: who they are, then the controls
 * that used to sit on the row (role, grade & section, deactivate, delete photo,
 * remove), the way the Super Admin lists show a person beside the table.
 */
function TeacherPreview({
  row,
  mode,
  readOnly,
  busy,
  onSetActive,
  onRemove,
  onRemovePhoto,
  onRoleSaved,
  advisory,
}: TeacherManageActionsProps & {
  readOnly: boolean;
  onRoleSaved: () => void;
  /** The grade & section picker; null when advisory editing is off. */
  advisory: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserAvatar name={row.fullName} avatarPath={row.avatarPath} size={56} variant="full" eager />
        <div className="min-w-0 space-y-0.5">
          <h2 className="truncate text-base font-semibold" title={row.fullName}>
            {row.listingName}
          </h2>
          <p className="truncate text-sm text-muted-foreground" title={row.email}>
            {row.email}
          </p>
        </div>
      </div>
      <TeacherStatusBadges row={row} />
      {!readOnly ? (
        <div className="flex flex-wrap gap-2">
          <TeacherManageButtons
            row={row}
            mode={mode}
            busy={busy}
            onSetActive={onSetActive}
            onRemove={onRemove}
            onRemovePhoto={onRemovePhoto}
          />
        </div>
      ) : null}
      <dl className="space-y-4 border-t border-border/60 pt-4">
        <PreviewFact label="Role">
          {row.designation === null ? (
            <span className="text-muted-foreground">Hasn&apos;t finished profiling</span>
          ) : readOnly ? (
            designationLabel(row.designation)
          ) : (
            <span className="flex flex-wrap items-center gap-1.5">
              {designationLabel(row.designation)}
              <TeacherRoleDialog row={row} onSaved={onRoleSaved} />
            </span>
          )}
        </PreviewFact>
        <PreviewFact label="Grade & section">
          {advisory ?? <AdvisoryText row={row} />}
        </PreviewFact>
        <PreviewFact label="ARAL learners">
          {row.aralLearnerCount > 0 ? row.aralLearnerCount : <NoValue />}
        </PreviewFact>
        <PreviewFact label="Approved">
          {row.approvedAt ? formatDate(row.approvedAt) : <NoValue />}
        </PreviewFact>
      </dl>
    </div>
  );
}

/** Blue status badges: Profiled and ARAL learners are facts, not warnings (owner 2026-12-01). */
const BLUE_BADGE =
  "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-200";

/** Names this list's remembered rows per page, row spacing and hidden columns. */
const TEACHERS_LIST_KEY = "school-head-teachers";

const TEACHER_COLUMNS: readonly ListColumn[] = [
  { key: "role", label: "Role" },
  { key: "advisory", label: "Grade & section" },
  { key: "aral", label: "ARAL learners" },
  { key: "profile", label: "Profile" },
  { key: "approved", label: "Approved" },
];

/**
 * The same search box and button group as every managed list (Filter, sort,
 * row spacing, columns, more), so Teachers matches Learners. Every value
 * lives in the URL; the filters a tab already answers are left out.
 */
function TeachersListSearch({ list }: { list: TeachersListPagination }) {
  const types = list.typeOptions ?? TEACHER_TYPE_FILTERS;
  const advisory = list.advisory ?? "all";
  const fields: ListFilterField[] = [];
  if (types.length > 0) {
    fields.push({
      key: "filter",
      label: "Teacher type",
      allLabel: "All types",
      value: list.filter === "all" ? "" : list.filter,
      options: types.map((t) => ({ value: t, label: TEACHER_TYPE_FILTER_LABELS[t] })),
    });
  }
  if (list.advisoryFacet !== false) {
    fields.push({
      key: "advisory",
      label: "Advisory",
      allLabel: "All advisory kinds",
      value: advisory === "all" ? "" : advisory,
      options: ADVISORY_FILTERS.map((a) => ({ value: a, label: ADVISORY_FILTER_LABELS[a] })),
    });
  }
  if (list.gradeOptions) {
    const sections = list.gradeOptions.find((g) => g.id === list.grade)?.sections ?? [];
    fields.push(
      {
        key: "grade",
        label: "Grade",
        allLabel: "All grades",
        value: list.grade ?? "",
        clears: ["section"],
        options: list.gradeOptions.map((g) => ({ value: g.id, label: g.label })),
      },
      {
        key: "section",
        label: "Section",
        allLabel: "All sections",
        value: list.section ?? "",
        disabledReason: list.grade ? undefined : "Pick a grade first",
        options: sections.map((sec) => ({ value: sec.id, label: sec.name })),
      }
    );
  }
  return (
    <div role="search" aria-label="Find teachers">
      <ListFilterBar
        basePath={list.basePath}
        q={list.q}
        resultCount={list.totalCount}
        searchLabel="Search teachers"
        labelVisible={false}
        searchPlaceholder="Name or email…"
        fields={fields}
        keepParams={["schoolId"]}
        toolbar={
          <ListToolbarControls
            list={TEACHERS_LIST_KEY}
            basePath={list.basePath}
            sort={list.sort && list.sortOptions ? { value: list.sort, options: list.sortOptions } : undefined}
            columns={TEACHER_COLUMNS}
            defaultPageSize={list.defaultPageSize}
            noun="teachers"
          />
        }
      />
    </div>
  );
}

function TeachersManagedTable({
  title,
  emptyLabel,
  rows,
  mode,
  readOnly = false,
  list,
  advisoryOptions,
  tabs,
  notice,
}: {
  title: string;
  emptyLabel: string;
  /** The page's tab strip, shown first inside the list card. */
  tabs?: ReactNode;
  /** A notice above the table (the capacity callouts). */
  notice?: ReactNode;
  rows: ActiveTeacherRow[];
  mode: "active" | "inactive";
  readOnly?: boolean;
  list?: TeachersListPagination;
  /**
   * Present only where advisory editing makes sense. Omitted for the inactive
   * table on purpose: an inactive teacher cannot sign in, and `advisorySectionId`
   * is unique, so parking a section on one would lock it away from every teacher
   * who could actually use it.
   */
  advisoryOptions?: AdvisoryGradeOption[];
}) {
  const router = useRouter();
  const [, startRowTransition] = useTransition();
  /**
   * `rowId:action` for the request in flight. A single table-wide pending flag
   * disabled every row's controls and spun none of them, so a School Head could
   * not tell which teacher was being changed.
   */
  const [actingKey, setActingKey] = useState<string | null>(null);
  /** The row shown in the Preview panel. A page, tab or filter change remounts the list and clears it. */
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /**
   * Rows hidden by an in-flight (or just-confirmed) deactivate/remove.
   *
   * Deliberately plain state, not `useOptimistic`: `useOptimistic` reverts to
   * the `rows` prop the instant the transition that dispatched it settles,
   * which — once the server action is followed by a separate
   * `router.refresh()` — happens *before* the refreshed `rows` (without this
   * row) actually arrives. That produced a real production bug: the row
   * reappeared for the gap between the two, then vanished again once the
   * refresh landed, reading as "takes forever and feels broken." Plain state
   * has no such revert; `resyncOverrides` (below) prunes an entry only once
   * that row's own signature has actually moved — see `visibleRows` and the
   * "hidden-row resync" tests in `row-resync.test.ts`.
   */
  const [hiddenIds, setHiddenIds] = useState<Record<string, true>>({});
  const hideRow = (id: string) =>
    setHiddenIds((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  const unhideRow = (id: string) =>
    setHiddenIds((prev) => {
      if (!(id in prev)) return prev;
      const rest = { ...prev };
      delete rest[id];
      return rest;
    });
  /**
   * Row-local advisory sets, so the chips reflect a change before the refresh.
   * The whole list per row rather than one id: adding a second section leaves
   * the first in place, and a rollback has to restore both.
   */
  const [advisoryOverrides, setAdvisoryOverrides] = useState<
    Record<string, string[]>
  >({});
  const [savingAdvisoryId, setSavingAdvisoryId] = useState<string | null>(null);

  /**
   * The options when advisory editing is on, `undefined` when it is off — one
   * value rather than a separate boolean, because TypeScript narrows this at the
   * use site and would not narrow `advisoryOptions` from a boolean flag.
   */
  const editableAdvisory = readOnly ? undefined : advisoryOptions;

  /**
   * Server data wins once it arrives for a row — but only for *that* row.
   *
   * This used to be `setAdvisoryOverrides({})` on every `[rows]` change,
   * which cleared every row's override on *any* refresh: a different row
   * saving, a search, a page turn, or the Refresh button below. If this
   * row's own save had not committed and refreshed yet, that wiped its
   * still-correct optimistic chip and snapped it back to the stale value
   * until its own refresh eventually caught up — the production "value
   * snaps back" bug. Comparing signatures per row means an unrelated
   * refresh leaves an in-flight row's override alone, and only clears it
   * once that row's own server data has actually moved.
   */
  const rowSignaturesRef = useRef<RowSignatures>(signaturesFor(rows));
  useEffect(() => {
    const nextSignatures = signaturesFor(rows);
    setAdvisoryOverrides((prev) =>
      resyncOverrides(prev, rowSignaturesRef.current, nextSignatures)
    );
    // Same rule for a hidden deactivate/remove: a row that is still in `rows`
    // (this refresh doesn't concern it) stays hidden; one whose signature has
    // moved — in practice, disappeared, since a deactivated/removed teacher
    // drops out of this query entirely — is unhidden because there is nothing
    // left to hide it from.
    setHiddenIds((prev) =>
      resyncOverrides(prev, rowSignaturesRef.current, nextSignatures)
    );
    rowSignaturesRef.current = nextSignatures;
  }, [rows]);

  const advisoryIdsFor = (row: ActiveTeacherRow): string[] =>
    row.id in advisoryOverrides
      ? advisoryOverrides[row.id]
      : row.assignments.map((a) => a.sectionId);

  const onChangeAdvisory = (
    row: ActiveTeacherRow,
    sectionId: string,
    op: "add" | "remove"
  ) => {
    const previous = advisoryIdsFor(row);
    const next =
      op === "add"
        ? previous.includes(sectionId)
          ? previous
          : [...previous, sectionId]
        : previous.filter((id) => id !== sectionId);
    if (next.length === previous.length && op === "add") return;

    setAdvisoryOverrides((prev) => ({ ...prev, [row.id]: next }));
    setSavingAdvisoryId(row.id);

    const fd = new FormData();
    fd.set("teacherId", row.id);
    fd.set("sectionId", sectionId);
    fd.set("op", op);

    startRowTransition(async () => {
      const res = await callAction(() => setTeacherAdvisorySection(fd));
      setSavingAdvisoryId(null);
      if (!res.ok) {
        // Roll back, so the chips never show an advisory that did not stick —
        // the cap and the occupied-section refusal both land here.
        setAdvisoryOverrides((prev) => ({ ...prev, [row.id]: previous }));
        toastFailure(res);
        return;
      }
      toast.success(
        op === "add"
          ? `Advisory added for ${row.fullName}`
          : next.length === 0
            ? `${row.fullName} is now ${
                row.advisoryMode === "FLOATING"
                  ? FLOATING_CHIP_LABEL.toLowerCase()
                  : UNASSIGNED_CHIP_LABEL.toLowerCase()
              }`
            : `Advisory removed for ${row.fullName}`
      );
      // No `router.refresh()` here or after the other row actions: each action
      // calls `revalidatePath`, so its own response already carries the
      // re-rendered page. A follow-up refresh rendered the whole roster (and
      // every query behind it) a second time per click.
    });
  };

  const optimisticRows = visibleRows(rows, hiddenIds);
  const displayCount = list?.totalCount ?? optimisticRows.length;

  const onSetActive = (row: ActiveTeacherRow, isActive: boolean) => {
    setActingKey(`${row.id}:setActive`);
    // Hidden instantly, outside the transition — a plain state update in an
    // event handler paints before the network call even starts. See the
    // `hiddenIds` state above for why this is not `useOptimistic`.
    hideRow(row.id);
    return runOptimistic(startRowTransition, async () => {
      const fd = new FormData();
      fd.set("userId", row.id);
      fd.set("isActive", isActive ? "true" : "false");
      try {
        const res = await setTeacherActive(fd);
        await settleActionResult(
          res,
          isActive ? "Teacher reactivated" : deactivatedToast(res)
        );
      } catch (err) {
        // The action failed (or was rejected) — nothing changed server-side,
        // so put the row back rather than leave it hidden until some later,
        // unrelated refresh happens to prune it.
        unhideRow(row.id);
        throw err;
      }
    }).finally(() => setActingKey(null));
  };

  const onRemove = (row: ActiveTeacherRow) => {
    setActingKey(`${row.id}:remove`);
    hideRow(row.id);
    return runOptimistic(startRowTransition, async () => {
      const fd = new FormData();
      fd.set("userId", row.id);
      try {
        const res = await removeTeacher(fd);
        await settleActionResult(res, "Teacher removed");
      } catch (err) {
        unhideRow(row.id);
        throw err;
      }
    }).finally(() => setActingKey(null));
  };

  const onRemovePhoto = (row: ActiveTeacherRow) => {
    setActingKey(`${row.id}:removePhoto`);
    return runOptimistic(startRowTransition, async () => {
      const fd = new FormData();
      fd.set("userId", row.id);
      const res = await callAction(() => removeUserAvatar(fd));
      if (!res.ok) {
        toastFailure(res);
        throw new ToastedError(res.error);
      }
      if (res.dryRun) {
        // Test Lab: same "nothing was saved" posture as `DryRunNotice`, just
        // as a toast since this is a click action, not a persistent form.
        toast("Test Lab — no photo was actually deleted.");
        return;
      }
      toast.success(`Deleted ${row.fullName}'s photo`);
      router.refresh();
    }).finally(() => setActingKey(null));
  };

  // Name, Email, Role, Grade & section, ARAL, Profile, Approved. The row's
  // controls live in the Preview panel (owner 2026-12-01).
  const hidden = useListHiddenColumns(TEACHERS_LIST_KEY);
  const show = (column: string) => !hidden.includes(column);
  const colSpan = 1 + TEACHER_COLUMNS.filter((c) => show(c.key)).length;
  const selected = optimisticRows.find((r) => r.id === selectedId) ?? null;
  const busyFor = (row: ActiveTeacherRow) =>
    actingKey === `${row.id}:setActive`
      ? ("setActive" as const)
      : actingKey === `${row.id}:remove`
        ? ("remove" as const)
        : actingKey === `${row.id}:removePhoto`
          ? ("removePhoto" as const)
          : null;
  const clearAdvisoryOverride = (row: ActiveTeacherRow) =>
    setAdvisoryOverrides((prev) => {
      if (!(row.id in prev)) return prev;
      const next = { ...prev };
      delete next[row.id];
      return next;
    });

  return (
    <ListLayout
      tabs={tabs}
      heading={
        tabs ? undefined : (
          <h2 className="text-base font-semibold">
            {title} <span className="text-muted-foreground">({displayCount})</span>
          </h2>
        )
      }
      search={list ? <TeachersListSearch list={list} /> : undefined}
      pager={
        list && list.totalCount > 0 ? (
          <ListPager
            basePath={list.basePath}
            page={list.page}
            pageSize={list.pageSize}
            totalPages={list.totalPages}
            totalCount={list.totalCount}
            noun="teachers"
            part="nav"
          />
        ) : null
      }
      notice={notice}
      footer={
        list && list.totalCount > 0 ? (
          <ListPager
            basePath={list.basePath}
            page={list.page}
            pageSize={list.pageSize}
            totalPages={list.totalPages}
            totalCount={list.totalCount}
            noun="teachers"
            part="count"
          />
        ) : null
      }
      preview={{
        noun: "teacher",
        title: selected?.fullName ?? null,
        onClose: () => setSelectedId(null),
        content: selected ? (
          <TeacherPreview
            key={selected.id}
            row={selected}
            mode={mode}
            readOnly={readOnly}
            busy={busyFor(selected)}
            onSetActive={onSetActive}
            onRemove={onRemove}
            onRemovePhoto={onRemovePhoto}
            onRoleSaved={() => clearAdvisoryOverride(selected)}
            advisory={
              editableAdvisory ? (
                <AdvisoryPicker
                  row={selected}
                  held={advisoryIdsFor(selected)}
                  options={editableAdvisory}
                  saving={savingAdvisoryId === selected.id}
                  disabled={savingAdvisoryId === selected.id || busyFor(selected) !== null}
                  onChange={onChangeAdvisory}
                  idPrefix="advisory-add-p"
                />
              ) : null
            }
          />
        ) : null,
      }}
    >
      <ListBusyRegion
        label="teachers"
        skeleton={
          <TableSectionSkeleton
            rows={Math.min(optimisticRows.length || 8, 8)}
            columns={colSpan}
            showToolbar={false}
          />
        }
      >
        <ResponsiveTable
          // Read-only columns; the controls moved to the Preview panel.
          breakpoint={900}
          table={
            <ListTable list={TEACHERS_LIST_KEY}>
              <TableHeader className="[&_tr]:border-t [&_th]:h-8">
                <TableRow>
                  <TableHead className="pl-4">Name</TableHead>
                  {show("role") ? <TableHead>Role</TableHead> : null}
                  {show("advisory") ? <TableHead>Grade &amp; section</TableHead> : null}
                  {show("aral") ? <TableHead>ARAL learners</TableHead> : null}
                  {show("profile") ? <TableHead>Profile</TableHead> : null}
                  {show("approved") ? <TableHead className="pr-4">Approved</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {optimisticRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={colSpan} className="py-6 text-center text-muted-foreground">
                      {emptyLabel}
                    </TableCell>
                  </TableRow>
                ) : (
                  optimisticRows.map((row) => (
                    <TableRow
                      key={row.id}
                      className="cursor-pointer"
                      data-state={selected?.id === row.id ? "selected" : undefined}
                      onClick={() => setSelectedId(row.id)}
                    >
                      <TableCell className="max-w-64 pl-4 font-medium">
                        <div className="flex min-w-0 items-center gap-2">
                          <UserAvatar
                            name={row.fullName}
                            avatarPath={row.avatarPath}
                            size={32}
                            variant="thumb"
                          />
                          <div className="flex min-w-0 flex-col">
                            {/* The keyboard way to pick the row; the click bubbles to it. */}
                            <button
                              type="button"
                              aria-pressed={selected?.id === row.id}
                              title={row.listingName}
                              className="block min-w-0 truncate rounded-sm text-left font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {row.listingName}
                            </button>
                            {/* The email sits under the name, as on the Super Admin lists. */}
                            <span className="truncate text-xs font-normal text-muted-foreground" title={row.email}>
                              {row.email}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      {show("role") ? (
                        <TableCell className="text-sm">
                          {row.designation === null ? (
                            <span className="text-muted-foreground">Hasn&apos;t finished profiling</span>
                          ) : (
                            designationLabel(row.designation)
                          )}
                        </TableCell>
                      ) : null}
                      {show("advisory") ? (
                        <TableCell className="max-w-56 text-sm">
                          <AdvisoryText row={row} />
                        </TableCell>
                      ) : null}
                      {show("aral") ? (
                        <TableCell className="text-sm tabular-nums">
                          {row.aralLearnerCount > 0 ? (
                            <Badge variant="outline" className={BLUE_BADGE}>
                              {row.aralLearnerCount}
                            </Badge>
                          ) : (
                            <NoValue />
                          )}
                        </TableCell>
                      ) : null}
                      {show("profile") ? (
                        <TableCell>
                          <ProfileBadge row={row} />
                        </TableCell>
                      ) : null}
                      {show("approved") ? (
                        <TableCell className="whitespace-nowrap pr-4 text-sm tabular-nums text-muted-foreground">
                          {row.approvedAt ? formatDate(row.approvedAt) : <NoValue />}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </ListTable>
          }
          stacked={
            optimisticRows.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">{emptyLabel}</p>
            ) : (
              <StackedList aria-label={title}>
                {optimisticRows.map((row) => (
                  <StackedRow
                    key={row.id}
                    leading={<UserAvatar name={row.fullName} avatarPath={row.avatarPath} size={32} variant="thumb" />}
                    title={row.listingName}
                    meta={<span className="truncate">{row.email}</span>}
                    state={<TeacherStatusBadges row={row} />}
                    onSelect={() => setSelectedId(row.id)}
                    selected={selected?.id === row.id}
                  />
                ))}
              </StackedList>
            )
          }
        />
      </ListBusyRegion>
    </ListLayout>
  );
}

/**
 * Rendered strictly INSIDE `ListNavigationProvider` (see `TeachersActiveTable`
 * below) — `useListNavigate`/`useListPending` are read by `TeachersManagedTable`
 * and `ListBusyRegion` further down the tree, so the provider has to be an
 * ancestor of this component, never a sibling rendered from the same return.
 */
function TeachersActiveTablePanel({
  rows,
  readOnly = false,
  list,
  advisoryOptions,
  tabs,
  notice,
}: {
  rows: ActiveTeacherRow[];
  readOnly?: boolean;
  list?: TeachersListPagination;
  advisoryOptions?: AdvisoryGradeOption[];
  tabs?: ReactNode;
  notice?: ReactNode;
}) {
  return (
    <TeachersManagedTable
      title="Active teachers"
      emptyLabel={
        list?.q || (list && (list.filter !== "all" || (list.advisory ?? "all") !== "all")) || list?.grade
          ? "No active teachers match your search or filters."
          : "No active teachers yet."
      }
      rows={rows}
      mode="active"
      readOnly={readOnly}
      list={list}
      advisoryOptions={advisoryOptions}
      tabs={tabs}
      notice={notice}
    />
  );
}

export function TeachersActiveTable(props: {
  rows: ActiveTeacherRow[];
  readOnly?: boolean;
  list?: TeachersListPagination;
  advisoryOptions?: AdvisoryGradeOption[];
  tabs?: ReactNode;
  notice?: ReactNode;
}) {
  return (
    <ListNavigationProvider>
      <TeachersActiveTablePanel {...props} />
    </ListNavigationProvider>
  );
}

export function TeachersInactiveTable({
  rows,
  readOnly = false,
  tabs,
}: {
  rows: ActiveTeacherRow[];
  readOnly?: boolean;
  tabs?: ReactNode;
}) {
  return (
    <TeachersManagedTable
      tabs={tabs}
      title="Inactive teachers"
      emptyLabel="No inactive teachers."
      rows={rows}
      mode="inactive"
      readOnly={readOnly}
    />
  );
}

/**
 * Teachers removed from this school. Read-only: removal deleted their login and
 * released their advisory, so there is nothing to restore from here — a removed
 * teacher registers again and is approved like anyone new.
 */
export function TeachersRemovedTable({ rows }: { rows: RemovedTeacherRow[] }) {
  return (
    <div>
        <div className="px-4 pb-1 text-sm font-medium">
          Removed teachers ({rows.length})
        </div>
        <ResponsiveTable
          table={
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Removed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="max-w-64 font-medium">
                      <CellText>{row.fullName}</CellText>
                    </TableCell>
                    <TableCell className="max-w-72 text-sm">
                      {row.email ? <CellText>{row.email}</CellText> : <NoValue />}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                      {formatDate(row.removedAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          }
          stacked={
            <StackedList aria-label="Removed teachers">
              {rows.map((row) => (
                <StackedRow
                  key={row.id}
                  className="sm:px-4"
                  title={row.fullName}
                  value={
                    <span className="text-xs font-normal text-muted-foreground">
                      {formatDate(row.removedAt)}
                    </span>
                  }
                  meta={<span className="truncate">{row.email ?? "No email"}</span>}
                />
              ))}
            </StackedList>
          }
        />
    </div>
  );
}

export function TeachersDeclinedTable({
  rows,
  readOnly = false,
}: {
  rows: DeclinedTeacherRow[];
  readOnly?: boolean;
}) {
  const allowReRegister = (row: DeclinedTeacherRow, className?: string) => (
    <ConfirmAction
      undo={{ message: `Deleting ${row.fullName}'s declined request…`, undone: "The request was kept", confirmFirst: true }}
      title={`Delete ${row.fullName}'s declined request permanently?`}
      description={`Their declined request and sign-in account are deleted and this cannot be undone. ${row.fullName} will have to register again from the start.`}
      confirmLabel="Delete permanently"
      variant="destructive"
      trigger={
        <Button size="sm" variant="outline" className={className}>
          Allow re-register
        </Button>
      }
      onConfirm={async () => {
        const fd = new FormData();
        fd.set("userId", row.id);
        const res = await callAction(() => clearRejectedTeacher(fd));
        if (!res.ok) {
          toastFailure(res);
          throw new ToastedError(res.error);
        }
        toast.success("They can register again");
      }}
    />
  );

  if (rows.length === 0) return null;

  return (
    <div>
        <div className="px-4 pb-1 text-sm font-medium">Declined ({rows.length})</div>
        <ResponsiveTable
          table={
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Rejected</TableHead>
                  {!readOnly ? (
                    <TableHead>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="max-w-64 font-medium">
                      <CellText>{row.fullName}</CellText>
                    </TableCell>
                    <TableCell className="max-w-72 text-sm">
                      <CellText>{row.email}</CellText>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                      {row.rejectedAt ? formatDate(row.rejectedAt) : <NoValue />}
                    </TableCell>
                    {!readOnly ? (
                      <TableCell>
                        <RowActions>{allowReRegister(row)}</RowActions>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          }
          stacked={
            <StackedList aria-label="Declined">
              {rows.map((row) => (
                <StackedRow
                  key={row.id}
                  className="sm:px-4"
                  title={row.fullName}
                  value={
                    row.rejectedAt ? (
                      <span className="text-xs font-normal text-muted-foreground">
                        {formatDate(row.rejectedAt)}
                      </span>
                    ) : undefined
                  }
                  meta={<span className="truncate">{row.email}</span>}
                >
                  {!readOnly ? allowReRegister(row, "lg:h-9") : null}
                </StackedRow>
              ))}
            </StackedList>
          }
        />
    </div>
  );
}
