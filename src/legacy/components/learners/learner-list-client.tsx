"use client";

import {
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ListNavigationProvider,
  useListNavigate,
} from "@/legacy/components/nav/list-navigation";
import { ListBusyRegion } from "@/legacy/components/loading";
import { Surface } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/legacy/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  NoValue,
  RowActions,
} from "@/legacy/components/ui/table";
import { ResponsiveTable, StackedList, StackedRow } from "@/legacy/components/ui/responsive-table";
import { GENDER_LABELS, GRADE_LEVEL_LABELS } from "@/lib/constants/enum-labels";
import { LearnerAvatar } from "@/components/learners/learner-avatar";
import { ReadingBandPill } from "@/components/learners/reading-band-pill";
import { LearnerBulkActions } from "@/legacy/components/learners/learner-bulk-actions";
import { LearnerListFooter } from "@/legacy/components/learners/learner-list-footer";
import {
  LearnerListToolbar,
  LearnerRosterNav,
  type AdvisoryOption,
  type LearnerGradeOption,
  type RosterUrlState,
  type SectionOption,
} from "@/legacy/components/learners/learner-list-toolbar";
import { EmptyState } from "@/legacy/components/dashboard";
import { LearnerTableSkeleton } from "@/legacy/components/learners/learner-roster-skeleton";
import {
  LEARNER_LIST_DEFAULT_PAGE_SIZE,
  totalPages as calcTotalPages,
  type LearnerAralStatusFilter,
  type LearnerGenderFilter,
  type LearnerListGradeFilter,
  type LearnerListSort,
} from "@/lib/learners/pagination";
import { Eye, MoreVertical, RotateCcw, Sparkles, Trash2, UserMinus } from "lucide-react";
import {
  LearnerPurgeConfirm,
  type PurgeTarget,
} from "@/components/learners/learner-purge-confirm";
import { toast } from "sonner";
import { archiveLearners, restoreLearner } from "@/lib/actions/learner";
import { callAction } from "@/lib/ui/call-action";
import { LearnerProfileModal } from "@/legacy/components/learners/learner-profile-modal";
import {
  AssignAralTeacherDialog,
  type AssignAralTeacherTarget,
} from "@/legacy/components/learners/assign-aral-teacher-dialog";
import { invalidateNavWarm } from "@/components/nav-prefetcher";
import { runOptimistic, settleActionResult } from "@/lib/ui/optimistic";
import {
  RemoveLearnerDialog,
  appendRemoval,
  type LearnerRemoval,
} from "@/components/learners/remove-learner-dialog";
import {
  archiveConfirmDescription,
  archiveConfirmLabel,
  archiveConfirmTitle,
  REMOVE_CANCEL_LABEL,
  removalDeletionLabel,
  type ArchiveTarget,
} from "@/components/learners/archive-confirm-copy";
import { cn } from "@/lib/utils";
import {
  useTeacherTransfers,
  type TeacherTransferConfig,
} from "@/legacy/components/learners/use-teacher-transfers";
import { TransferRequestedBadge } from "@/components/learners/transfer-requested-badge";

/*
 * DIRECTION CONTRACT — teacher roster (/teacher/learners), v2
 *
 * THESIS      The owner's v2 Learners mockups are the spec: tabs and the
 *             Advisory switcher above one panel holding the filter bar, the
 *             table (xl and up) or a one-line-per-learner list (below xl), and
 *             the footer.
 *
 * TRUTH NOTES
 *  - The mockup shows an LRN column. `Learner` stores no LRN, so the column
 *    shows Age, which the roster already had (owner decision).
 *  - The mockup shows a photo per learner. `Learner` has no photo column, so
 *    the slot carries initials instead. See learner-avatar.
 *  - The mockup tints "High Emergent" green and "Grade-level Ready" blue,
 *    which breaks the band ramp on a page read to find struggling readers.
 *    The pill treatment is kept; the hue order is corrected. See
 *    reading-band-pill.
 *  - Actions: View opens the read-only Student Profile dialog; the ⋮ menu
 *    holds Enroll as ARAL (only for a learner not in the program yet) and
 *    Archive. Edit lives in the profile dialog's footer, so no row carries it.
 *    The archived view keeps its visible Restore button.
 */

/** Debounce pause before applying typed search (ms). */
export const SEARCH_DEBOUNCE_MS = 500;

export type LearnerListRow = {
  id: string;
  fullName: string;
  /** Surname-first display form ("Lastname, Firstname Middlename"), built
   * server-side by `formatListingNameFromRecord`. `fullName` stays the
   * stored Firstname-first value search and import depend on. */
  listingName: string;
  age: number;
  gender: keyof typeof GENDER_LABELS;
  isAralLearner: boolean;
  archivedAt: string | null;
  /** Null when the learner's grade doesn't collect English (Kinder/Grade 1/Grade 2). */
  englishReadingProfile: string | null;
  filipinoReadingProfile: string;
  section: { id: string; name: string } | null;
  /** Grade owning this learner — used for the detail link in multi-advisory lists. */
  gradeLevelId: string;
  gradeType: string;
  /** The transfer request waiting for this learner, if any. */
  pendingTransfer?: { requestId: string; toSectionName: string; requestedById: string | null } | null;
};

export type LearnerListClientProps = {
  /** List route base — defaults to `/teacher/learners`. */
  basePath?: string;
  grade?: LearnerListGradeFilter;
  section?: string;
  advisory?: string | null;
  gender: LearnerGenderFilter;
  aralStatus: LearnerAralStatusFilter;
  sort?: LearnerListSort;
  grades?: LearnerGradeOption[];
  /** Sections in the listed grades — the Section facet's options. */
  sections: SectionOption[];
  /** Sections this teacher advises — the switcher, facet and Advisory column. */
  advisories?: AdvisoryOption[];
  schoolId?: string;
  isSuperAdmin: boolean;
  /** Current page rows from the server (already filtered/paginated). */
  learners: LearnerListRow[];
  page: number;
  pageSize: number;
  totalCount: number;
  q: string;
  /** Whether this is the recoverable archived-records view. */
  archivedView?: boolean;
  /** The streamed Add New Learner control, rendered beside the switcher. */
  addControl?: React.ReactNode;
  /** Request transfer data; absent (Super Admin) hides the transfer actions. */
  transfer?: TeacherTransferConfig;
};

const HEAD_CLASS =
  "whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-muted-foreground";

/** "Grade 3" → "3", "Kinder" → "K"; the Advisory chip's short grade. */
function shortGrade(gradeType: string): string {
  const label = GRADE_LEVEL_LABELS[gradeType] ?? gradeType;
  const m = /^Grade (\d+)$/.exec(label);
  if (m) return m[1];
  return label === "Kinder" ? "K" : label;
}

function gradeAndSection(l: LearnerListRow): string {
  const grade = GRADE_LEVEL_LABELS[l.gradeType] ?? l.gradeType;
  return l.section ? `${grade} - ${l.section.name}` : grade;
}

const ARAL_CHIP =
  "inline-flex items-center rounded-full bg-aral-100 px-2.5 py-1 text-xs font-semibold text-aral-strong dark:bg-aral-900/40";

/** Stable passthrough: a new Set per render would re-run the optimistic reducer. */
const NO_LEAVING_IDS: ReadonlySet<string> = new Set();

/**
 * Public entry point. `ListNavigationProvider` has to be an ANCESTOR of every
 * hook consumer that needs the real shared pending flag — including this
 * component's own `useListNavigate()` call — so it is rendered here, one
 * level above the panel, rather than returned from inside it. (Wrapping it
 * around your own return value does not work: hooks read context from a
 * component's position in the tree, not from JSX it renders below itself.)
 */
export function LearnerListClient(props: LearnerListClientProps) {
  return (
    <ListNavigationProvider>
      <LearnerListPanel {...props} />
    </ListNavigationProvider>
  );
}

function LearnerListPanel({
  basePath = "/teacher/learners",
  grade = "all",
  section = "all",
  advisory = null,
  gender,
  aralStatus,
  sort = "name",
  sections,
  advisories = [],
  grades = [],
  schoolId,
  isSuperAdmin,
  learners: serverLearners,
  page,
  pageSize = LEARNER_LIST_DEFAULT_PAGE_SIZE,
  totalCount,
  q,
  archivedView = false,
  addControl,
  transfer,
}: LearnerListClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const navigate = useListNavigate();
  const [inputValue, setInputValue] = useState(q);
  /**
   * Instant, pre-network feedback for the search box: the debounce (below)
   * intentionally waits 500ms before it even starts a navigation, so without
   * this flag a typing user sees nothing for half a second before the round
   * trip that itself takes time on top. Set the instant a key lands, cleared
   * once the roster's own `q` prop reflects the settled search (see the `q`
   * sync below) — the same moment the shared list-navigation pending flag
   * (driven by the eventual `navigate()` call) would also clear.
   */
  const [searchBusy, setSearchBusy] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  /** Learner whose read-only profile dialog is open; `null` when closed. */
  const [profileLearnerId, setProfileLearnerId] = useState<string | null>(null);
  /** Subject of the open ARAL tutor picker; `null` when closed. */
  const [aralTarget, setAralTarget] = useState<AssignAralTeacherTarget | null>(
    null
  );
  /** Learners awaiting archive confirmation; `null` when no confirm is open. */
  const [archiveTarget, setArchiveTarget] = useState<ArchiveTarget | null>(null);
  const [purgeTarget, setPurgeTarget] = useState<PurgeTarget | null>(null);
  const transfers = useTeacherTransfers({
    config: isSuperAdmin ? undefined : transfer,
    onDone: () => setSelected(new Set()),
  });

  // Adopt the URL's `q` (e.g. browser back/forward) during render, per the
  // React docs "adjusting state when a prop changes" pattern.
  const [prevQ, setPrevQ] = useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    setInputValue(q);
    setSearchBusy(false);
  }

  /**
   * Rows that leave this view on archive (or restore, in the archived view)
   * disappear on click rather than after the refresh lands. Reverts on its own
   * if the action fails, because the transition ends without new props.
   */
  const [leavingIds, markLeaving] = useOptimistic(
    NO_LEAVING_IDS,
    (prev: ReadonlySet<string>, ids: string[]): ReadonlySet<string> =>
      new Set([...prev, ...ids])
  );
  // React replays the reducer on every render while the transition is pending,
  // so `leavingIds` is a new Set each time. Memoize on its contents, or every
  // render hands children a new `learners` array and effects keyed on it loop.
  const leavingKey = [...leavingIds].sort().join(",");
  const learners = useMemo(() => {
    if (!leavingKey) return serverLearners;
    const leaving = new Set(leavingKey.split(","));
    return serverLearners.filter((l) => !leaving.has(l.id));
  }, [serverLearners, leavingKey]);

  const visibleIds = useMemo(() => learners.map((l) => l.id), [learners]);

  // A new page (or a new filter) is a different set of rows — carrying a
  // selection across it would let a teacher delete learners they can't see.
  // Adjusted during render (React docs "adjusting state when a prop changes"
  // pattern) rather than an effect.
  const [prevVisibleIds, setPrevVisibleIds] = useState(visibleIds);
  if (visibleIds !== prevVisibleIds) {
    setPrevVisibleIds(visibleIds);
    setSelected((prev) => {
      // Rows hidden optimistically by an in-flight archive are not a new page;
      // pruning them here would lose the selection if the archive then fails.
      if (prev.size === 0 || leavingKey) return prev;
      const visible = new Set(visibleIds);
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }

  const clearDebounce = () => {
    if (debounceRef.current !== null) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  };

  useEffect(() => () => clearDebounce(), []);

  const pushSearch = (raw: string) => {
    clearDebounce();
    const next = raw.trim();
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("q", next);
    else params.delete("q");
    params.delete("page");
    const qs = params.toString();
    navigate(qs ? `${basePath}?${qs}` : basePath);
  };

  const handleSearchChange = (value: string) => {
    setInputValue(value);
    // Instant feedback on keystroke — well before the debounce below even
    // starts the navigation that would otherwise raise it.
    setSearchBusy(true);
    clearDebounce();
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      pushSearch(value);
    }, SEARCH_DEBOUNCE_MS);
  };

  const handleSearchSubmit = () => {
    pushSearch(inputValue);
  };

  const urlState: RosterUrlState = {
    q,
    grade,
    section,
    advisory,
    gender,
    aralStatus,
    sort,
    perPage: pageSize !== LEARNER_LIST_DEFAULT_PAGE_SIZE ? pageSize : undefined,
    schoolId,
    archivedView,
  };

  const pages = calcTotalPages(totalCount, pageSize);
  const advisoryById = new Map(advisories.map((a) => [a.id, a]));
  const filtered =
    grade !== "all" ||
    section !== "all" ||
    advisory !== null ||
    gender !== "all" ||
    aralStatus !== "all";

  const pageSearchParams: Record<string, string | undefined> = {
    q: q.trim() || undefined,
    grade: grade !== "all" ? grade : undefined,
    section: section !== "all" ? section : undefined,
    advisory: advisory ?? undefined,
    gender: gender !== "all" ? gender : undefined,
    aralStatus: aralStatus !== "all" ? aralStatus : undefined,
    sort: sort !== "name" ? sort : undefined,
    perPage:
      pageSize !== LEARNER_LIST_DEFAULT_PAGE_SIZE ? String(pageSize) : undefined,
    schoolId,
    filter: archivedView ? "archived" : undefined,
  };

  const selectedOnPage = visibleIds.filter((id) => selected.has(id));
  const allSelected =
    visibleIds.length > 0 && selectedOnPage.length === visibleIds.length;
  const someSelected = selectedOnPage.length > 0 && !allSelected;
  const selectable = !isSuperAdmin && !archivedView;

  const toggleAll = (checked: boolean) => {
    setSelected(checked ? new Set(visibleIds) : new Set());
  };

  const toggleOne = (id: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  /** Opens the confirmation; nothing is archived until it is confirmed. */
  const requestArchive = (rows: LearnerListRow[]) => {
    if (rows.length === 0) return;
    setArchiveTarget({
      ids: rows.map((l) => l.id),
      name: rows.length === 1 ? rows[0].fullName : null,
      aralCount: rows.filter((l) => l.isAralLearner).length,
    });
  };

  /**
   * Resolves on success, rejects (already toasted) on failure, so the dialog
   * stays open for a retry with the selection intact. The rows come back as the
   * transition ends without new props.
   */
  const archive = (ids: string[], removal: LearnerRemoval) =>
    runOptimistic(startTransition, async () => {
      markLeaving(ids);
      const fd = new FormData();
      for (const id of ids) fd.append("learnerIds", id);
      appendRemoval(fd, removal);
      const res = await callAction(() => archiveLearners(fd));
      await settleActionResult(
        res,
        `${ids.length} learner${ids.length === 1 ? "" : "s"} removed`
      );
      setSelected(new Set());
      invalidateNavWarm();
      router.refresh();
    });

  const handleRestoreOne = (id: string) => {
    startTransition(async () => {
      markLeaving([id]);
      const fd = new FormData();
      fd.set("id", id);
      const res = await callAction(() => restoreLearner(fd));
      try {
        await settleActionResult(res, "Learner restored");
      } catch {
        return; // Already toasted; the row comes back as the transition ends.
      }
      invalidateNavWarm();
      router.refresh();
    });
  };

  /** The row menu's enrolment: a learner not in ARAL yet. */
  const openEnrollOne = (l: LearnerListRow) =>
    setAralTarget({
      learnerIds: [l.id],
      learnerName: l.fullName,
      currentTeacherId: null,
      enrolling: true,
    });

  const openBulkAral = () => {
    const picked = learners.filter((l) => selected.has(l.id));
    if (picked.length === 0) return;
    // Archived learners live behind their own filter, so a selection is wholly
    // archived or wholly active — never mixed. The action would refuse them with
    // a message about the roster, which is not the reason.
    if (picked.every((l) => l.archivedAt)) {
      toast.error("Removed learners cannot be enrolled in ARAL");
      return;
    }
    const rows = picked.filter((l) => !l.archivedAt);
    setAralTarget({
      learnerIds: rows.map((l) => l.id),
      learnerName: rows.length === 1 ? (rows[0]?.fullName ?? null) : null,
      currentTeacherId: null,
      // Every one of them already in ARAL makes this a change of ARAL tutor, and the
      // dialog says so rather than offering to enroll them twice.
      enrolling: rows.some((l) => !l.isAralLearner),
    });
  };

  /** ⋮ menu for a row. `withView` adds View profile (phone list). */
  const rowMenu = (l: LearnerListRow, withView: boolean) => {
    const canEnroll = !isSuperAdmin && !l.isAralLearner && !l.archivedAt;
    const canArchive = !isSuperAdmin && !l.archivedAt;
    const transferItem = transfers.menuItem(l);
    if (!withView && !canEnroll && !canArchive && !transferItem) return null;
    return (
      // Not modal: its items open dialogs, and a modal menu handing focus to a
      // modal dialog loops between the two focus traps.
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="size-11 shrink-0 rounded-md lg:size-9"
            disabled={pending}
            aria-label={`More actions for ${l.fullName}`}
          >
            <MoreVertical className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {withView ? (
            <DropdownMenuItem onSelect={() => setProfileLearnerId(l.id)}>
              <Eye className="size-4" aria-hidden />
              View profile
            </DropdownMenuItem>
          ) : null}
          {canEnroll ? (
            <DropdownMenuItem
              onSelect={() => openEnrollOne(l)}
              className="text-aral-700 focus:text-aral-700 dark:text-aral-300 dark:focus:text-aral-300"
            >
              <Sparkles className="size-4" aria-hidden />
              Enroll as ARAL
            </DropdownMenuItem>
          ) : null}
          {transferItem}
          {canArchive ? (
            <DropdownMenuItem onSelect={() => requestArchive([l])}>
              <UserMinus className="size-4" aria-hidden />
              Remove
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const restoreButton = (l: LearnerListRow) => (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="rounded-md"
      disabled={pending}
      onClick={() => handleRestoreOne(l.id)}
      aria-label={`Restore ${l.fullName}`}
    >
      <RotateCcw className="size-4" aria-hidden />
      Restore
    </Button>
  );

  const archivedActions = (l: LearnerListRow) => (
    <>
      {restoreButton(l)}
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="rounded-md text-destructive hover:text-destructive"
        disabled={pending}
        onClick={() => setPurgeTarget({ id: l.id, fullName: l.fullName })}
        aria-label={`Delete ${l.fullName} permanently`}
      >
        <Trash2 className="size-4" aria-hidden />
        <span className="hidden sm:inline">Delete</span>
      </Button>
    </>
  );

  /**
   * A phone row's actions, as labelled buttons in its expanded panel: the
   * same choices as the ⋮ menu, with View profile first.
   */
  const panelActions = (l: LearnerListRow) => {
    if (!isSuperAdmin && archivedView) {
      return <div className="flex flex-wrap gap-2">{archivedActions(l)}</div>;
    }
    const canEnroll = !isSuperAdmin && !l.isAralLearner && !l.archivedAt;
    const canArchive = !isSuperAdmin && !l.archivedAt;
    return (
      <div className="flex flex-wrap gap-2">
        {!archivedView ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-md"
            onClick={() => setProfileLearnerId(l.id)}
          >
            <Eye className="size-4" aria-hidden />
            View profile
          </Button>
        ) : null}
        {canEnroll ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-md border-aral-300 text-aral-700 hover:text-aral-800 dark:border-aral-700 dark:text-aral-300"
            disabled={pending}
            onClick={() => openEnrollOne(l)}
          >
            <Sparkles className="size-4" aria-hidden />
            Enroll as ARAL
          </Button>
        ) : null}
        {transfers.panelButton(l, pending)}
        {canArchive ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-md"
            disabled={pending}
            onClick={() => requestArchive([l])}
          >
            <UserMinus className="size-4" aria-hidden />
            Remove
          </Button>
        ) : null}
      </div>
    );
  };

  const rowNumber = (i: number) => (page - 1) * pageSize + i + 1;

  return (
    <div className="flex flex-col gap-4">
      <LearnerRosterNav
        basePath={basePath}
        state={urlState}
        addControl={addControl}
      />

      <Surface as="section" className="overflow-hidden rounded-lg">
        <LearnerListToolbar
          basePath={basePath}
          state={urlState}
          grades={grades}
          sections={sections}
          advisories={advisories}
          pageSize={pageSize}
          searchValue={inputValue}
          onSearchChange={handleSearchChange}
          onSearchSubmit={handleSearchSubmit}
          resultCount={totalCount}
          onNavigate={navigate}
          bulkActions={
            selectable ? (
              <LearnerBulkActions
                selectedCount={selectedOnPage.length}
                onArchive={() =>
                  requestArchive(learners.filter((l) => selected.has(l.id)))
                }
                onEnrollAral={openBulkAral}
                onRequestTransfer={
                  transfers.enabled
                    ? () => transfers.openFor(learners.filter((l) => selected.has(l.id)))
                    : undefined
                }
                pending={pending}
              />
            ) : null
          }
        />

        <ListBusyRegion label="learners" skeleton={<LearnerTableSkeleton />}>
        {searchBusy ? (
          <LearnerTableSkeleton />
        ) : totalCount === 0 ? (
          <div className="p-4">
            <EmptyState
              title={
                q.trim()
                  ? "No matching learners"
                  : filtered
                    ? "No learners match these filters"
                    : archivedView
                      ? "No removed learners"
                      : "No learners yet"
              }
              description={
                q.trim()
                  ? "Try a different name search."
                  : filtered
                    ? "Clear a filter to widen the list."
                    : archivedView
                      ? "Learners you remove appear here for 30 days and can be restored."
                      : "Add a learner using the Add New Learner button."
              }
            />
          </div>
        ) : (
          <ResponsiveTable
            // Ten columns: the full table needs ~1100px of its own width.
            breakpoint={1100}
            table={
              <Table>
                <TableHeader>
                  <TableRow>
                    {selectable && (
                      <TableHead className="w-10">
                        <Checkbox
                          checked={
                            allSelected ? true : someSelected ? "indeterminate" : false
                          }
                          onCheckedChange={(v) => toggleAll(v === true)}
                          aria-label="Select all learners on this page"
                        />
                      </TableHead>
                    )}
                    <TableHead numeric className={`${HEAD_CLASS} w-10`}>#</TableHead>
                    <TableHead className={HEAD_CLASS}>Learner Name</TableHead>
                    <TableHead numeric className={HEAD_CLASS}>Age</TableHead>
                    <TableHead className={HEAD_CLASS}>Grade &amp; Section</TableHead>
                    <TableHead className={HEAD_CLASS}>Advisory</TableHead>
                    <TableHead className={HEAD_CLASS}>Gender</TableHead>
                    <TableHead className={HEAD_CLASS}>English Level</TableHead>
                    <TableHead className={HEAD_CLASS}>Filipino Level</TableHead>
                    <TableHead className={HEAD_CLASS}>ARAL Status</TableHead>
                    <TableHead className={HEAD_CLASS}>
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {learners.map((l, i) => {
                    const isSelected = selected.has(l.id);
                    const adv = l.section ? advisoryById.get(l.section.id) : undefined;
                    return (
                      <TableRow
                        key={l.id}
                        data-state={isSelected ? "selected" : undefined}
                        className={l.archivedAt ? "opacity-70" : undefined}
                      >
                        {selectable && (
                          <TableCell className="w-10">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={(v) => toggleOne(l.id, v === true)}
                              aria-label={`Select ${l.fullName}`}
                            />
                          </TableCell>
                        )}
                        <TableCell numeric className="text-muted-foreground">
                          {rowNumber(i)}
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center gap-3">
                            <LearnerAvatar id={l.id} fullName={l.fullName} />
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="whitespace-nowrap font-medium text-foreground">
                                {l.listingName}
                              </span>
                              {l.archivedAt && (
                                <>
                                  <Badge variant="outline">Removed</Badge>
                                  <span className="whitespace-nowrap text-xs text-muted-foreground">
                                    {removalDeletionLabel(l.archivedAt)}
                                  </span>
                                </>
                              )}
                              {l.pendingTransfer ? (
                                <TransferRequestedBadge toSectionName={l.pendingTransfer.toSectionName} />
                              ) : null}
                            </span>
                          </span>
                        </TableCell>
                        <TableCell numeric>{l.age ?? <NoValue />}</TableCell>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {gradeAndSection(l)}
                        </TableCell>
                        <TableCell>
                          {adv && l.section ? (
                            <span className="inline-flex whitespace-nowrap rounded-sm bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-900/30 dark:text-blue-200">
                              {shortGrade(l.gradeType)} - {l.section.name}
                            </span>
                          ) : (
                            <NoValue />
                          )}
                        </TableCell>
                        <TableCell>{GENDER_LABELS[l.gender]}</TableCell>
                        <TableCell>
                          <ReadingBandPill
                            profile={l.englishReadingProfile}
                            gradeType={l.gradeType}
                          />
                        </TableCell>
                        <TableCell>
                          <ReadingBandPill
                            profile={l.filipinoReadingProfile}
                            gradeType={l.gradeType}
                          />
                        </TableCell>
                        <TableCell>
                          {l.isAralLearner ? (
                            <span className={ARAL_CHIP}>ARAL</span>
                          ) : (
                            <NoValue />
                          )}
                        </TableCell>
                        <TableCell>
                          <RowActions className="gap-1.5">
                            {!archivedView && (
                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className="size-11 rounded-md lg:size-9"
                                onClick={() => setProfileLearnerId(l.id)}
                              >
                                <Eye className="size-4" aria-hidden />
                                <span className="sr-only">
                                  View {l.fullName}&apos;s profile
                                </span>
                              </Button>
                            )}
                            {!isSuperAdmin && archivedView
                              ? archivedActions(l)
                              : rowMenu(l, false)}
                          </RowActions>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            }
            stacked={
            // Same expand-to-act row as the Super Admin lists: the name keeps the
            // row's width, and the reading levels and every action open in place
            // under it instead of crowding a ⋮ button beside the name.
            <StackedList aria-label="Learners">
              {learners.map((l, i) => {
                const isSelected = selected.has(l.id);
                const adv = l.section ? advisoryById.get(l.section.id) : undefined;
                return (
                  <StackedRow
                    key={l.id}
                    className={cn("sm:px-4", isSelected && "bg-muted/60", l.archivedAt && "opacity-70")}
                    leading={
                      <span className="flex items-center gap-2.5">
                        {selectable && (
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={(v) => toggleOne(l.id, v === true)}
                            aria-label={`Select ${l.fullName} in list`}
                          />
                        )}
                        <span className="w-5 shrink-0 text-center text-sm tabular-nums text-muted-foreground">
                          {rowNumber(i)}
                        </span>
                        <LearnerAvatar id={l.id} fullName={l.fullName} />
                      </span>
                    }
                    title={l.listingName}
                    meta={
                      <>
                        <span className="truncate">
                          Age {l.age ?? "—"} · {gradeAndSection(l)}
                        </span>
                        {l.isAralLearner ? <span className={ARAL_CHIP}>ARAL</span> : null}
                        {l.archivedAt ? <span>{removalDeletionLabel(l.archivedAt)}</span> : null}
                        {l.pendingTransfer ? (
                          <TransferRequestedBadge toSectionName={l.pendingTransfer.toSectionName} />
                        ) : null}
                      </>
                    }
                    details={[
                      {
                        label: "English level",
                        value: (
                          <ReadingBandPill profile={l.englishReadingProfile} gradeType={l.gradeType} />
                        ),
                      },
                      {
                        label: "Filipino level",
                        value: (
                          <ReadingBandPill profile={l.filipinoReadingProfile} gradeType={l.gradeType} />
                        ),
                      },
                      { label: "Gender", value: GENDER_LABELS[l.gender] },
                      {
                        label: "Advisory",
                        value: adv && l.section ? `${shortGrade(l.gradeType)} - ${l.section.name}` : "—",
                      },
                    ]}
                    detailActions={panelActions(l)}
                  />
                );
              })}
            </StackedList>
            }
          />
        )}
        </ListBusyRegion>

        <LearnerListFooter
          basePath={basePath}
          page={page}
          totalPages={pages}
          totalCount={totalCount}
          pageSize={pageSize}
          searchParams={pageSearchParams}
        />
      </Surface>

      {/* One dialog instance for the whole page — the open row is state, not
          markup, so switching rows re-fetches instead of remounting. The row's
          ARAL flag rides along so the dialog's footer names its ARAL action
          correctly while the fetch is still in flight. */}
      <LearnerProfileModal
        learnerId={profileLearnerId}
        onClose={() => setProfileLearnerId(null)}
        isSuperAdmin={isSuperAdmin}
        initialIsAralLearner={
          learners.find((l) => l.id === profileLearnerId)?.isAralLearner ?? false
        }
        transferAction={transfers.profileAction(
          learners.find((l) => l.id === profileLearnerId),
          () => setProfileLearnerId(null)
        )}
      />

      {transfers.dialogs}

      {/* Also one instance, and for the same reason: the row menu and the bulk
          menu are two ways into one decision, so they set its subject rather
          than each carrying a dialog of their own. */}
      <AssignAralTeacherDialog
        target={aralTarget}
        onClose={() => setAralTarget(null)}
        onDone={() => setSelected(new Set())}
      />

      {purgeTarget ? (
        <LearnerPurgeConfirm
          key={purgeTarget.id}
          target={purgeTarget}
          onClose={() => setPurgeTarget(null)}
          onPurged={() => {
            invalidateNavWarm();
            router.refresh();
          }}
        />
      ) : null}

      {archiveTarget ? (
        <RemoveLearnerDialog
          open
          onOpenChange={(next) => {
            if (!next) setArchiveTarget(null);
          }}
          title={archiveConfirmTitle(archiveTarget)}
          description={archiveConfirmDescription(archiveTarget)}
          confirmLabel={archiveConfirmLabel(archiveTarget)}
          cancelLabel={REMOVE_CANCEL_LABEL}
          onConfirm={(removal) => archive(archiveTarget.ids, removal)}
        />
      ) : null}
    </div>
  );
}
