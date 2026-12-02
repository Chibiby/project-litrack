"use client";

import Link from "next/link";
import { Ellipsis, Filter, ListOrdered, Upload } from "lucide-react";
import { ListLinkTabs } from "@/components/admin/management/list-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { FilterMenu } from "@/components/ui/filter-menu";
import { SelectItem } from "@/components/ui/select";
import { FacetSelect } from "@/components/ui/facet-select";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Tip } from "@/components/ui/tip";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  LIST_TOOLBAR_BUTTON,
  LIST_TOOLBAR_FILTER,
  LIST_TOOLBAR_SEARCH,
  LIST_TOOLBAR_SEARCH_INPUT,
  ListColumnsMenu,
  ListDensityToggle,
  ListSortButton,
  useListViewPrefs,
  type ListColumn,
} from "@/components/admin/management/list-toolbar";
import { setListDensity, toggleListColumn } from "@/lib/ui/list-view-prefs";
import {
  LEARNER_LIST_SORTS,
  LEARNER_PAGE_SIZE_OPTIONS,
  type LearnerAralStatusFilter,
  type LearnerGenderFilter,
  type LearnerListSort,
} from "@/lib/learners/pagination";

/**
 * v2 roster controls, to the owner's Learners mockups.
 *
 * `LearnerRosterTabs` heads the list card: every learner, each advisory,
 * then Removed learners. The highlighted advisory dropdown lives in the page hero's
 * top-right corner instead (see `TeacherLearnersPage`), not in this row.
 * `LearnerListToolbar` is the panel's own top row: one joined toolbar
 * (search, Filter with every facet, Sort, More with rows per page), then the
 * advisory filter and bulk actions.
 *
 * Every control writes the URL; the page re-reads it. Advisory, Grade and
 * Section all narrow the same rows, so each change settles the other two
 * rather than leaving a combination that can only match nothing: picking an
 * advisory pins its grade and clears Section; picking a grade drops a section
 * and an advisory from another grade; picking a section drops the advisory.
 */

/** Still exported for the ARAL grade pages' section filter. */
export type SectionOption = { id: string; name: string };

export type LearnerGradeOption = {
  id: string;
  label: string;
};

/** A section this teacher advises. */
export type AdvisoryOption = {
  id: string;
  gradeLevelId: string;
  /** "Grade 3 - Atis" */
  label: string;
};

/** The roster's current URL state, as every control needs to rebuild it. */
export type RosterUrlState = {
  q: string;
  grade: string;
  section: string;
  advisory: string | null;
  gender: LearnerGenderFilter;
  aralStatus: LearnerAralStatusFilter;
  sort: LearnerListSort;
  perPage?: number;
  schoolId?: string;
  archivedView: boolean;
};

export const ARAL_PROFILING_HREF = "/teacher/aral/profiling";

/** Build the roster URL from state; defaults are left out, page resets to 1. */
export function rosterHref(basePath: string, s: RosterUrlState): string {
  const sp = new URLSearchParams();
  const set = (k: string, v: string | undefined | null, skip = "all") => {
    if (v && v !== skip) sp.set(k, v);
  };
  set("schoolId", s.schoolId);
  set("filter", s.archivedView ? "archived" : undefined);
  set("q", s.q.trim());
  set("grade", s.grade);
  set("section", s.section);
  set("advisory", s.advisory);
  set("gender", s.gender);
  set("aralStatus", s.aralStatus);
  set("sort", s.sort, "name");
  set("perPage", s.perPage ? String(s.perPage) : undefined);
  const qs = sp.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Apply an Advisory choice, settling Grade and Section with it. */
export function withAdvisory(
  s: RosterUrlState,
  advisory: string | null,
  advisories: readonly AdvisoryOption[]
): RosterUrlState {
  const picked = advisories.find((a) => a.id === advisory);
  if (!picked) return { ...s, advisory: null };
  return { ...s, advisory: picked.id, grade: picked.gradeLevelId, section: "all" };
}

/** Apply a Grade choice: a section or advisory from another grade is dropped. */
export function withGrade(
  s: RosterUrlState,
  grade: string,
  advisories: readonly AdvisoryOption[]
): RosterUrlState {
  const advisory = advisories.find((a) => a.id === s.advisory);
  const keepAdvisory = advisory && (grade === "all" || advisory.gradeLevelId === grade);
  return {
    ...s,
    grade,
    section: "all",
    advisory: keepAdvisory ? s.advisory : null,
  };
}

/** Apply a Section choice: an advisory filter would contradict it. */
export function withSection(s: RosterUrlState, section: string): RosterUrlState {
  return { ...s, section, advisory: section === "all" ? s.advisory : null };
}

/**
 * The roster's tabs, inside the list card like every other list (owner
 * 2026-12-03): every learner, one tab per advisory section, then Removed
 * learners. A tab keeps the search, filters and sort, and starts at page 1.
 */
export function LearnerRosterTabs({
  basePath,
  state,
  advisories,
}: {
  basePath: string;
  state: RosterUrlState;
  advisories: readonly AdvisoryOption[];
}) {
  const live = { ...state, archivedView: false };
  const tabs = [
    {
      key: "all",
      label: advisories.length > 0 ? "All advisories" : "All learners",
      href: rosterHref(basePath, { ...live, advisory: null, grade: "all", section: "all" }),
    },
    ...advisories.map((a) => ({
      key: a.id,
      label: a.label,
      href: rosterHref(basePath, withAdvisory(live, a.id, advisories)),
    })),
    {
      key: "removed",
      label: "Removed learners",
      href: rosterHref(basePath, { ...state, archivedView: true, advisory: null, grade: "all", section: "all" }),
    },
  ];
  const current = state.archivedView ? "removed" : (state.advisory ?? "all");
  return <ListLinkTabs tabs={tabs} current={current} label="Learner lists" />;
}

type ToolbarProps = {
  basePath: string;
  state: RosterUrlState;
  grades: readonly LearnerGradeOption[];
  sections: readonly SectionOption[];
  advisories: readonly AdvisoryOption[];
  pageSize: number;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  /** Total matching rows, for the search field's screen-reader status text. */
  resultCount?: number;
  onNavigate: (href: string) => void;
  /** The bulk action menu, owned by the list so it can see the selection. */
  bulkActions?: React.ReactNode;
  /** Enroll learner, as group segments right after the search box. */
  addControl?: React.ReactNode;
  /** "Import from file" in the More menu; absent when nothing can be enrolled. */
  importHref?: string;
  /** Names this list's memory of row spacing and hidden columns. */
  listKey: string;
  /** Columns a teacher may hide. */
  columns: readonly ListColumn[];
};

function Facets({
  basePath,
  state,
  grades,
  sections,
  advisories,
  onNavigate,
  idPrefix,
  className,
}: Pick<
  ToolbarProps,
  "basePath" | "state" | "grades" | "sections" | "advisories" | "onNavigate"
> & { idPrefix: string; className?: string }) {
  const go = (next: RosterUrlState) => onNavigate(rosterHref(basePath, next));
  return (
    <>
      <FacetSelect
        id={`${idPrefix}-grade`}
        label="Grade"
        value={state.grade}
        onValueChange={(v) => go(withGrade(state, v, advisories))}
        className={className}
      >
        <SelectItem value="all">All Grades</SelectItem>
        {grades.map((g) => (
          <SelectItem key={g.id} value={g.id}>
            {g.label}
          </SelectItem>
        ))}
      </FacetSelect>
      <FacetSelect
        id={`${idPrefix}-section`}
        label="Section"
        value={state.section}
        onValueChange={(v) => go(withSection(state, v))}
        className={className}
      >
        <SelectItem value="all">All Sections</SelectItem>
        {sections.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.name}
          </SelectItem>
        ))}
      </FacetSelect>
      <FacetSelect
        id={`${idPrefix}-gender`}
        label="Gender"
        value={state.gender}
        onValueChange={(v) => go({ ...state, gender: v as LearnerGenderFilter })}
        className={className}
      >
        <SelectItem value="all">All</SelectItem>
        <SelectItem value="MALE">Male</SelectItem>
        <SelectItem value="FEMALE">Female</SelectItem>
      </FacetSelect>
      <FacetSelect
        id={`${idPrefix}-aral`}
        label="ARAL Status"
        value={state.aralStatus}
        onValueChange={(v) =>
          go({ ...state, aralStatus: v as LearnerAralStatusFilter })
        }
        className={className}
      >
        <SelectItem value="all">All</SelectItem>
        <SelectItem value="enrolled">Enrolled</SelectItem>
        <SelectItem value="not-enrolled">Not enrolled</SelectItem>
      </FacetSelect>
    </>
  );
}

export function LearnerListToolbar(props: ToolbarProps) {
  const { searchValue, onSearchChange, onSearchSubmit, resultCount, bulkActions, pageSize } =
    props;
  const { basePath, state, onNavigate, addControl, importHref, listKey, columns } = props;
  const prefs = useListViewPrefs(listKey);
  const compact = (prefs.density ?? "default") === "compact";

  const activeCount = [state.grade, state.section, state.gender, state.aralStatus].filter(
    (v) => v !== "all"
  ).length;
  const go = (next: RosterUrlState) => onNavigate(rosterHref(basePath, next));

  return (
    <div className="flex flex-col gap-2">
      {/* One joined toolbar, like every other list (owner 2026-12-03): search,
          Enroll learner, Filter (every facet), Sort, row spacing, columns and
          More (rows per page, import). The advisory is the tab strip now. */}
      <TooltipProvider delayDuration={300}>
        <ButtonGroup className="min-w-0 max-w-full shrink">
          <SearchInput
            value={searchValue}
            onValueChange={onSearchChange}
            onSubmit={onSearchSubmit}
            resultCount={resultCount}
            label="Search learners by name"
            placeholder="Name or keyword…"
            className={LIST_TOOLBAR_SEARCH}
            inputClassName={LIST_TOOLBAR_SEARCH_INPUT}
          />
          {addControl}
          <FilterMenu
            activeCount={activeCount}
            title="Filter"
            icon={Filter}
            tooltip="Filter the list"
            className={LIST_TOOLBAR_FILTER}
            onClear={() =>
              go({ ...state, grade: "all", section: "all", gender: "all", aralStatus: "all" })
            }
          >
            <Facets {...props} idPrefix="learner-facet" />
          </FilterMenu>
          <ListSortButton
            value={state.sort}
            options={LEARNER_LIST_SORTS.options}
            onValueChange={(sort) => go({ ...state, sort })}
          />
          {/* Spacing and columns shape the table, which phones never show. */}
          <ListDensityToggle
            className="max-sm:hidden"
            compact={compact}
            onToggle={() => setListDensity(listKey, compact ? "default" : "compact")}
          />
          <ListColumnsMenu
            className="max-sm:hidden"
            columns={columns}
            hidden={prefs.hidden}
            onToggle={(key) => toggleListColumn(listKey, key)}
          />
          <DropdownMenu>
            <Tip label={importHref ? "Import and rows per page" : "Rows per page"}>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" className={LIST_TOOLBAR_BUTTON} aria-label="More options">
                  <Ellipsis className="size-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
            </Tip>
            <DropdownMenuContent align="end" className="w-56">
              {importHref ? (
                <>
                  <DropdownMenuItem asChild>
                    <Link href={importHref}>
                      <Upload className="size-4" aria-hidden />
                      Import from file
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              ) : null}
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <ListOrdered className="size-4" aria-hidden />
                  Rows per page
                  <span className="ml-auto pl-3 text-xs tabular-nums text-muted-foreground">{pageSize}</span>
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup
                    value={String(pageSize)}
                    onValueChange={(v) => go({ ...state, perPage: Number(v) })}
                  >
                    {LEARNER_PAGE_SIZE_OPTIONS.map((size) => (
                      <DropdownMenuRadioItem key={size} value={String(size)} className="tabular-nums">
                        {size}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuContent>
          </DropdownMenu>
        </ButtonGroup>
      </TooltipProvider>
      {bulkActions ? <div className="flex flex-wrap items-center gap-2">{bulkActions}</div> : null}
    </div>
  );
}
