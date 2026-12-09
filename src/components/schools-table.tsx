"use client";

import { useOptimistic, useState, useTransition } from "react";
import { PageNav } from "@/components/ui/pagination";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";
import { FilterMenu, FilterMenuField } from "@/components/ui/filter-menu";
import { ButtonGroup } from "@/components/ui/button-group";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  NoValue,
  RowActions,
} from "@/components/ui/table";
import { Filter, Plus, Trash2, ExternalLink, KeyRound, Copy, CheckCircle2, AlertTriangle, Eye, Pencil } from "lucide-react";
import { copyText } from "@/lib/ui/copy-text";
import { cn } from "@/lib/utils";
import { deleteSchool, regenerateSchoolHeadCredential } from "@/lib/actions/school";
import { SchoolActiveToggle } from "@/components/admin/school-active-toggle";
import { ConfirmAction } from "@/components/confirm-action";
import { callAction } from "@/lib/ui/call-action";
import { isActionFailure } from "@/lib/errors/client";
import { setSchoolActive } from "@/lib/actions/school-management";
import { ADMIN_ROUTES } from "@/lib/routes/admin";
import { SCHOOL_HEAD_ROUTES } from "@/lib/routes/school-head";
import { SortSelect } from "@/components/ui/sort-select";
import type { SortOption } from "@/lib/sort/registry";
import type { SchoolsListSort } from "@/lib/cache/schools-list";
import {
  listOptimisticReducer,
  runOptimistic,
  settleActionResult,
  type ListOptimisticOp,
} from "@/lib/ui/optimistic";
import {
  ListNavigationProvider,
  useListNavigate,
} from "@/components/nav/list-navigation";
import { ListBusyRegion, TableSectionSkeleton } from "@/components/loading";
import { PrefetchLink } from "@/components/nav/prefetch-link";
import { ResponsiveTable, StackedList, StackedRow } from "@/components/ui/responsive-table";
import { ListFilterBar, type ListFilterField } from "@/components/admin/management/list-filter-bar";
import { ListPager } from "@/components/admin/management/list-pager";
import {
  LIST_TOOLBAR_BUTTON,
  LIST_TOOLBAR_FILTER,
  LIST_TOOLBAR_SEARCH,
  LIST_TOOLBAR_SEARCH_INPUT,
  ListTable,
  ListToolbarControls,
  useListHiddenColumns,
  type ListColumn,
} from "@/components/admin/management/list-toolbar";
import { Tip } from "@/components/ui/tip";
import { SchoolSidePanel } from "@/components/admin/school-side-panel";
import { REGIONS } from "@/components/admin/school-regions";
import { exportAdminSchoolsList } from "@/lib/actions/admin-list-export";
import { exportDistrictSchoolsList } from "@/lib/actions/scoped-list-export";
import { TableFloor } from "@/components/ui/table-floor";

export type SchoolRow = {
  id: string;
  name: string;
  schoolIdCode: string;
  region: string | null;
  division: string | null;
  isActive: boolean;
  users: number;
  learners: number;
  /**
   * The training tenant. Kept in this admin table even while it is hidden
   * from the login page and the dashboard counts — an admin has to be able to
   * see and manage the school whose visibility they are switching.
   */
  isDemo: boolean;
};

/**
 * A district admin's list comes from `resolveScopeSchools`, which carries the
 * district but no user/learner counts, so those two are optional here and the
 * district column set never renders them.
 */
export type SchoolsTableRow = Omit<SchoolRow, "users" | "learners"> & {
  users?: number;
  learners?: number;
  district?: string | null;
};

/**
 * What the viewer may do from this table. The server actions enforce the same
 * rules; hiding a control is only the courtesy of not offering it.
 */
export type SchoolsTableCapabilities = {
  toggleActive: boolean;
  resetHead: boolean;
  /** The row link leads to an edit form rather than a read-only view. */
  edit: boolean;
  delete: boolean;
  /** "Open as School Head" (`?schoolId=` impersonated view). */
  openAsSchoolHead: boolean;
  /** Region filter and the Region/Division/Users/Learners columns. */
  columns: "admin" | "district";
  /**
   * The caller's whole scope is one district, computed server-side from the
   * admin's assignment — never inferred from the rows on the current page,
   * which a search or a filter can thin to one district by accident. Only
   * meaningful with `columns: "district"`; hides the District column, which
   * would otherwise repeat the same value down every row.
   */
  singleDistrict?: boolean;
  basePath: string;
  emptyMessage: string;
  /** The toolbar's "New school" button (division only). */
  create: boolean;
  /** Which export the toolbar's "Export to Excel" runs; each re-checks its own scope. */
  exportList: "division" | "district";
};

// Not exported: a Server Component importing a value from this client module
// would receive a client reference, not the object.
const ADMIN_SCHOOLS_TABLE_CAPABILITIES: SchoolsTableCapabilities = {
  toggleActive: true,
  resetHead: true,
  edit: false,
  delete: true,
  openAsSchoolHead: true,
  columns: "admin",
  basePath: ADMIN_ROUTES.schools,
  emptyMessage: "No schools found. Create your first school to get started.",
  create: true,
  exportList: "division",
};

export type SchoolsTableList = {
  page: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  q: string;
  region: string;
  status: "" | "active" | "inactive";
  /** Exact district filter; only offered when the caller passes `districtOptions`. */
  district?: string;
  /**
   * "Sort by" for this table. Optional so `list` stays a safe superset for
   * any caller that does not wire it — mirrors `TeachersActiveTable`'s
   * `list.sort`/`list.sortOptions` pattern. `SchoolsListSort` and the option
   * list live in `@/lib/cache/schools-list`, a `server-only` module; both are
   * imported here as types only (erased at compile time by
   * `isolatedModules`), so the actual option data must be threaded in as a
   * prop by the server page rather than imported at runtime from a Client
   * Component.
   */
  sort?: SchoolsListSort;
  sortOptions?: readonly SortOption<SchoolsListSort>[];
};

function RegenButton({
  schoolId,
  schoolName,
  onCredential,
  className = "h-11 w-11 lg:h-9 lg:w-10",
}: {
  schoolId: string;
  schoolName: string;
  onCredential: (value: string) => void;
  className?: string;
}) {
  return (
    <ConfirmAction
      title={`Reset password for ${schoolName}'s School Head?`}
      description="The password goes back to the School ID, and any password the School Head chose will stop working. The new password is shown on this page after the reset, until you dismiss it."
      confirmLabel="Reset password"
      variant="destructive"
      trigger={
        <Button
          type="button"
          variant="ghost"
          // An icon button that happened to be drawn at `sm`'s box. The default
          // className keeps the exact `size="sm"` footprint (h-9/w-10) from `lg`
          // up, with the 44px touch floor below it.
          size="icon"
          className={className}
          title="Reset School Head password to the School ID"
          aria-label={`Reset School Head password to the School ID for ${schoolName}`}
        >
          <KeyRound className="h-4 w-4" aria-hidden />
        </Button>
      }
      onConfirm={async () => {
        const fd = new FormData();
        fd.set("schoolId", schoolId);
        const res = await callAction(() => regenerateSchoolHeadCredential(fd));
        if (!res.ok) return res;
        if (res.data?.password) {
          onCredential(res.data.password);
        }
      }}
    />
  );
}

function DemoChip() {
  return (
    <span
      className="shrink-0 rounded-full border border-aral-300 bg-aral-50 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-aral-700 dark:border-aral-800 dark:bg-aral-950 dark:text-aral-300"
      title="Training data. Hidden from the login page except inside a demo session."
    >
      Demo
    </span>
  );
}

function SchoolStatusBadge({ active }: { active: boolean }) {
  return active ? (
    <Badge className="shrink-0 bg-primary/10 text-primary hover:bg-primary/10">Active</Badge>
  ) : (
    <Badge variant="secondary" className="shrink-0">
      Inactive
    </Badge>
  );
}

/** The admin Schools toolbar memory key and the columns it can hide. */
const SCHOOLS_LIST = "admin-schools";
const SCHOOLS_COLUMNS: readonly ListColumn[] = [
  { key: "region", label: "Region" },
  { key: "division", label: "Division" },
  { key: "users", label: "Users" },
  { key: "learners", label: "Learners" },
];
/** The district admin's Schools toolbar: its own memory, District instead of Region and Division. */
const DISTRICT_SCHOOLS_LIST = "district-schools";
const DISTRICT_SCHOOLS_COLUMNS: readonly ListColumn[] = [
  { key: "district", label: "District" },
  { key: "users", label: "Users" },
  { key: "learners", label: "Learners" },
];

/** The filters the toolbar layout offers, as URL-backed fields. */
function schoolFilterFields(
  list: SchoolsTableList,
  districtOptions: string[] | undefined,
  region: boolean
): ListFilterField[] {
  const fields: ListFilterField[] = region
    ? [
        {
          key: "region",
          label: "Region",
          allLabel: "All regions",
          value: list.region,
          options: REGIONS.map((r) => ({ value: r.value, label: r.label })),
        },
      ]
    : [];
  if (districtOptions) {
    fields.push({
      key: "district",
      label: "District",
      allLabel: "All districts",
      value: list.district ?? "",
      options: districtOptions.map((d) => ({ value: d, label: d })),
      searchable: true,
    });
  }
  fields.push({
    key: "status",
    label: "Status",
    allLabel: "All status",
    value: list.status,
    options: [
      { value: "active", label: "Active" },
      { value: "inactive", label: "Inactive" },
    ],
  });
  return fields;
}

/** The plain table, or the toolbar list table that follows its row spacing. */
function SchoolsTableShell({ toolbar, list, children }: { toolbar: boolean; list: string; children: React.ReactNode }) {
  return toolbar ? <ListTable list={list}>{children}</ListTable> : <Table>{children}</Table>;
}

function hrefFor(list: SchoolsTableList, page: number, basePath: string): string {
  const params = new URLSearchParams();
  if (list.q) params.set("q", list.q);
  if (list.region) params.set("region", list.region);
  if (list.status) params.set("status", list.status);
  if (list.district) params.set("district", list.district);
  if (list.sort) params.set("sort", list.sort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

function SchoolsPager({
  list,
  hrefFor: buildHref,
}: {
  list: SchoolsTableList;
  hrefFor: (list: SchoolsTableList, page: number) => string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-sm text-muted-foreground">
        Page {list.page.toLocaleString()} of {list.totalPages.toLocaleString()}
      </span>
      <PageNav
        page={list.page}
        totalPages={list.totalPages}
        label="Schools pages"
        hrefFor={(page) => buildHref(list, page)}
      />
    </div>
  );
}

/**
 * Thin wrapper so `useListNavigate`/`useListPending` inside
 * `SchoolsTableInner` (and its `SchoolsPager`) resolve to THIS table's own
 * `ListNavigationProvider` rather than the no-provider fallback — a hook
 * call sees only ANCESTOR context, so it must live inside the provider's
 * subtree, not in the same component that renders the provider.
 */
export function SchoolsTable(props: {
  schools: SchoolsTableRow[];
  list: SchoolsTableList;
  /** Defaults to the Super Admin console's full set. */
  capabilities?: Partial<SchoolsTableCapabilities>;
  /** District names for a District filter; omitted hides the filter. */
  districtOptions?: string[];
  /**
   * The Teachers-style layout (owner request 2026-11-27): one card with the
   * title, search, Filter, the shared toolbar (sort, row spacing, columns,
   * more) and a New school button in its top row, the pages beside them.
   * Admin Schools page only.
   */
  toolbar?: boolean;
}) {
  return (
    <ListNavigationProvider>
      <SchoolsTableInner {...props} />
    </ListNavigationProvider>
  );
}

function SchoolsTableInner({
  schools,
  list,
  capabilities,
  districtOptions,
  toolbar = false,
}: {
  schools: SchoolsTableRow[];
  list: SchoolsTableList;
  capabilities?: Partial<SchoolsTableCapabilities>;
  districtOptions?: string[];
  toolbar?: boolean;
}) {
  const caps: SchoolsTableCapabilities = { ...ADMIN_SCHOOLS_TABLE_CAPABILITIES, ...capabilities };
  const { basePath } = caps;
  const isAdminColumns = caps.columns === "admin";
  const showDistrictColumn = !isAdminColumns && !caps.singleDistrict;
  const detailHref = (id: string) => `${basePath}/${id}`;
  const DetailIcon = caps.edit ? Pencil : Eye;
  const detailVerb = caps.edit ? "Edit" : "View";
  // Both lists stay card lists through tablet widths (this block is
  // `lg:hidden`), so their controls keep the full 44px touch floor all the
  // way to `lg` rather than the 36px `size="sm"` collapses to from `sm` up.
  const mobileTouch = "h-11";
  const navigate = useListNavigate();
  const listName = isAdminColumns ? SCHOOLS_LIST : DISTRICT_SCHOOLS_LIST;
  const hidden = useListHiddenColumns(listName);
  // Only the toolbar layout has the column picker.
  const show = (column: string) => !toolbar || !hidden.includes(column);
  // Toolbar layout: a row click shows that school's details and controls in a
  // panel beside the table, 7/10 table · 3/10 panel, as on Teachers (owner
  // request 2026-11-27). The list remounts on page and filter changes, which
  // clears the pick.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [credential, setCredential] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [, startTransition] = useTransition();
  /**
   * The school whose toggle is in flight. A single table-wide flag put *every*
   * row's toggle into its loading state at once, so changing one school read as
   * if the whole list were changing.
   */
  const [actingId, setActingId] = useState<string | null>(null);
  const [searchValue, setSearchValue] = useState(list.q);
  const [prevListQ, setPrevListQ] = useState(list.q);
  // The last term this box sent to the URL. When that same term comes back it
  // is our own search landing, and adopting it would erase characters typed
  // while the request was in flight.
  const [pushedQ, setPushedQ] = useState(list.q);
  const [optimisticSchools, dispatchOptimistic] = useOptimistic(
    schools,
    (state: SchoolsTableRow[], op: ListOptimisticOp<SchoolsTableRow>) =>
      listOptimisticReducer(state, op)
  );

  if (list.q !== prevListQ) {
    setPrevListQ(list.q);
    if (list.q !== pushedQ) {
      setSearchValue(list.q);
      setPushedQ(list.q);
    }
  }

  const pushList = (next: {
    page?: number;
    q?: string;
    region?: string;
    status?: SchoolsTableList["status"];
    district?: string;
  }) => {
    const params = new URLSearchParams();
    const q = next.q !== undefined ? next.q : list.q;
    const region = next.region !== undefined ? next.region : list.region;
    const status = next.status !== undefined ? next.status : list.status;
    const district = next.district !== undefined ? next.district : list.district ?? "";
    const page = next.page !== undefined ? next.page : list.page;
    if (q) params.set("q", q);
    if (region) params.set("region", region);
    if (status) params.set("status", status);
    if (district) params.set("district", district);
    if (list.sort) params.set("sort", list.sort);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    navigate(qs ? `${basePath}?${qs}` : basePath);
  };

  const searchNow = (value: string) => {
    const term = value.trim();
    if (term === pushedQ) return;
    setPushedQ(term);
    pushList({ page: 1, q: term });
  };

  const toggleActive = (school: SchoolsTableRow, nextActive: boolean) => {
    setActingId(school.id);
    // The rejection still travels to the toggle, which is what keeps its own
    // busy label alive until the action settles either way.
    return runOptimistic(startTransition, async () => {
      dispatchOptimistic({
        type: "patch",
        id: school.id,
        patch: { isActive: nextActive },
      });
      const fd = new FormData();
      fd.set("schoolId", school.id);
      fd.set("isActive", nextActive ? "true" : "false");
      const res = await setSchoolActive(fd);
      await settleActionResult(
        res,
        nextActive ? "School activated" : "School deactivated"
      );
    }).finally(() => setActingId(null));
  };

  const hasActiveFilters = Boolean(list.q || list.region || list.status || list.district);
  const activeParts = [
    list.district ? `District: ${list.district}` : "",
    list.region ? `Region: ${list.region}` : "",
    list.status ? `Status: ${list.status === "active" ? "Active" : "Inactive"}` : "",
    list.q ? `Search: “${list.q}”` : "",
  ].filter(Boolean);
  // A page past the last one (old bookmark, shrunk list): the list is not
  // empty, so say where the schools are instead of "no schools".
  const pastEnd = list.totalCount > 0 && list.page > list.totalPages;
  const emptyContent = pastEnd ? (
    <>
      Page {list.page} is past the end — there {list.totalPages === 1 ? "is 1 page" : `are ${list.totalPages} pages`}{" "}
      of schools.{" "}
      <Link
        href={hrefFor(list, 1, basePath)}
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        Go to page 1
      </Link>
    </>
  ) : hasActiveFilters ? (
    <>
      No schools match {activeParts.join(" · ")}.{" "}
      <Link
        href={list.sort ? `${basePath}?sort=${list.sort}` : basePath}
        className="font-medium text-primary underline-offset-4 hover:underline"
      >
        Clear filters
      </Link>
    </>
  ) : (
    caps.emptyMessage
  );

  const from =
    list.totalCount > 0 ? (list.page - 1) * list.pageSize + 1 : 0;
  const to = Math.min(list.page * list.pageSize, list.totalCount);

  /**
   * One school's actions, shared by the desktop row (revealed on hover) and
   * the phone row's expanded area (`touch`: 44px targets, labelled).
   */
  const selected = toolbar ? (optimisticSchools.find((s) => s.id === selectedId) ?? null) : null;
  const select = toolbar ? (school: SchoolsTableRow) => setSelectedId(school.id) : undefined;

  const schoolActions = (school: SchoolsTableRow, touch: boolean) => (
    <>
      <Button
        asChild
        variant="ghost"
        size="sm"
        className={touch ? mobileTouch : undefined}
        aria-label={`${detailVerb} ${school.name}`}
      >
        <PrefetchLink href={detailHref(school.id)}>
          <DetailIcon className="h-4 w-4" aria-hidden />
        </PrefetchLink>
      </Button>
      {caps.toggleActive ? (
        <SchoolActiveToggle
          schoolId={school.id}
          isActive={school.isActive}
          schoolName={school.name}
          pending={actingId === school.id}
          onToggle={(nextActive) => toggleActive(school, nextActive)}
          className={touch ? mobileTouch : undefined}
        />
      ) : null}
      {caps.resetHead ? (
        <RegenButton
          schoolId={school.id}
          schoolName={school.name}
          onCredential={setCredential}
          className={touch ? "size-11" : undefined}
        />
      ) : null}
      {caps.delete ? (
        <ConfirmAction
          undo={{ message: "1 school removed" }}
          title="Remove this school?"
          description={`${school.name} will be hidden from active lists. Its data is kept. You can restore it from Removed schools, linked under the list.`}
          confirmLabel="Remove"
          variant="destructive"
          trigger={
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className={cn("text-destructive hover:text-destructive", touch && mobileTouch)}
              aria-label={`Remove ${school.name}`}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          }
          onConfirm={async () => {
            const fd = new FormData();
            fd.set("id", school.id);
            const res = await callAction(() => deleteSchool(fd));
            if (isActionFailure(res)) return res;
            toast.success("School removed");
          }}
        />
      ) : null}
      {caps.openAsSchoolHead ? (
        <Link
          href={`${SCHOOL_HEAD_ROUTES.dashboard}?schoolId=${school.id}`}
          prefetch={true}
          aria-label={`Open ${school.name} as School Head`}
          className={cn(
            "inline-flex items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            touch ? "min-h-11 min-w-11" : "size-9"
          )}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
        </Link>
      ) : null}
    </>
  );

  return (
    <div className={cn(toolbar && "grid gap-4 lg:grid-cols-10 lg:items-start")}>
    <div
      className={
        toolbar
          ? "min-w-0 space-y-3 overflow-hidden snow-cap rounded-lg border border-border/60 bg-card lg:col-span-7"
          : "space-y-4"
      }
    >
      {credential ? (
        <Card className={cn("border-warning-200 bg-warning-50 dark:border-warning-900/60 dark:bg-warning-950/40", toolbar && "m-3 sm:m-4")}>
          <CardContent className="space-y-3 pt-4">
            <div className="flex items-start gap-2 text-warning-950 dark:text-warning-100">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Password reset to the School ID</p>
                <p className="text-sm text-warning-900/90 dark:text-warning-100/90">
                  The School Head can sign in now with their School ID below, and choose a private
                  password afterwards.
                </p>
              </div>
            </div>
            <div className="break-all rounded-lg border bg-card p-3 font-mono text-sm">
              {credential}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={async () => {
                  if (!(await copyText(credential))) return;
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? (
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                ) : (
                  <Copy className="mr-2 h-4 w-4" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
              <Button type="button" size="sm" onClick={() => setCredential(null)}>
                Dismiss
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {toolbar ? (
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 px-3 pt-4 sm:px-4">
          <h2 className="shrink-0 pt-2.5 text-base font-semibold lg:pt-1.5">
            Schools <span className="text-muted-foreground">({list.totalCount.toLocaleString()})</span>
          </h2>
          <div role="search" aria-label="Find schools" className="min-w-0 flex-1 basis-full sm:basis-0">
            <ListFilterBar
              basePath={basePath}
              q={list.q}
              resultCount={list.totalCount}
              searchLabel="Search schools"
              labelVisible={false}
              searchPlaceholder="School name or ID…"
              fields={schoolFilterFields(list, districtOptions, isAdminColumns)}
              // Was the hero's "New school" button; sits after search, before Filter (owner request 2026-11-27).
              beforeFilter={
                caps.create ? (
                <Tip label="New school">
                  <Button asChild variant="outline" className={LIST_TOOLBAR_BUTTON}>
                    <Link href={ADMIN_ROUTES.newSchool} prefetch={true} aria-label="New school">
                      <Plus className="size-4" aria-hidden />
                    </Link>
                  </Button>
                </Tip>
                ) : undefined
              }
              toolbar={
                <ListToolbarControls
                  list={listName}
                  basePath={basePath}
                  sort={list.sort && list.sortOptions ? { value: list.sort, options: list.sortOptions } : undefined}
                  columns={
                    isAdminColumns
                      ? SCHOOLS_COLUMNS
                      : DISTRICT_SCHOOLS_COLUMNS.filter((c) => c.key !== "district" || showDistrictColumn)
                  }
                  defaultPageSize={list.pageSize}
                  noun="schools"
                  onExport={caps.exportList === "district" ? exportDistrictSchoolsList : exportAdminSchoolsList}
                />
              }
            />
          </div>
          {list.totalCount > 0 ? (
            <div className="ml-auto">
              <ListPager
                basePath={basePath}
                page={list.page}
                pageSize={list.pageSize}
                totalPages={list.totalPages}
                totalCount={list.totalCount}
                noun="schools"
                part="nav"
              />
            </div>
          ) : null}
        </div>
      ) : (() => {
        // One joined toolbar, as on every list: search, then Filter holding
        // every filter and the sort (owner request 2026-12-02).
        const trigger = "h-11 w-full lg:h-9";
        const wrap = (label: string, control: React.ReactNode) => <FilterMenuField label={label}>{control}</FilterMenuField>;
        const activeCount = [list.region, list.district, list.status].filter(Boolean).length;

        const controls = (
          <>
            {isAdminColumns
              ? wrap(
                  "Region",
                  <Select
                    value={list.region || "all"}
                    onValueChange={(value) =>
                      pushList({ page: 1, region: value === "all" ? "" : value })
                    }
                  >
                    <SelectTrigger className={trigger} aria-label="Filter by region">
                      <SelectValue placeholder="Filter by..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All regions</SelectItem>
                      {REGIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )
              : null}
            {districtOptions
              ? wrap(
                  "District",
                  <Select
                    value={list.district || "all"}
                    onValueChange={(value) =>
                      pushList({ page: 1, district: value === "all" ? "" : value })
                    }
                  >
                    <SelectTrigger className={trigger} aria-label="Filter by district">
                      <SelectValue placeholder="District" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All districts</SelectItem>
                      {districtOptions.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )
              : null}
            {wrap(
              "Status",
              <Select
                value={list.status || "all"}
                onValueChange={(value) =>
                  pushList({ page: 1, status: value === "all" ? "" : (value as "active" | "inactive") })
                }
              >
                <SelectTrigger className={trigger} aria-label="Filter by status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            )}
            {list.sort && list.sortOptions ? (
              <SortSelect
                mode="link"
                id="schools-sort"
                basePath={basePath}
                value={list.sort}
                options={list.sortOptions}
                searchParams={{
                  q: list.q || undefined,
                  region: list.region || undefined,
                  status: list.status || undefined,
                  district: list.district || undefined,
                }}
              />
            ) : null}
          </>
        );

        return (
          <div className="flex flex-wrap items-center gap-2">
            <TooltipProvider delayDuration={300}>
              <ButtonGroup className="min-w-0 shrink">
                <SearchInput
                  value={searchValue}
                  onValueChange={setSearchValue}
                  onDebouncedChange={searchNow}
                  resultCount={list.totalCount}
                  label="Search schools"
                  placeholder="School name…"
                  className={LIST_TOOLBAR_SEARCH}
                  inputClassName={LIST_TOOLBAR_SEARCH_INPUT}
                />
                <FilterMenu activeCount={activeCount} title="Filter" icon={Filter} tooltip="Filter the list" className={LIST_TOOLBAR_FILTER}>
                  {controls}
                </FilterMenu>
              </ButtonGroup>
            </TooltipProvider>
            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-11 lg:h-9"
                onClick={() => {
                  setSearchValue("");
                  setPushedQ("");
                  pushList({ page: 1, q: "", region: "", status: "", district: "" });
                }}
              >
                Clear
              </Button>
            ) : null}
          </div>
        );
      })()}

      {toolbar ? null : (
      <div className="text-sm text-muted-foreground">
        {pastEnd
          ? `${list.totalCount} results on ${list.totalPages} ${list.totalPages === 1 ? "page" : "pages"}`
          : `Showing ${from} to ${to} of ${list.totalCount} results`}
      </div>
      )}

      <ListBusyRegion
        label="schools"
        skeleton={<TableSectionSkeleton rows={8} columns={8} showToolbar={false} />}
      >
      <TableFloor>
        {optimisticSchools.length === 0 ? (
          <div className={cn("rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground", toolbar && "mx-4 mb-4")}>
            {emptyContent}
          </div>
        ) : (
          <ResponsiveTable
            // Admin view has eight columns plus five actions: it needs ~1100px.
            // The toolbar layout drops the actions column (they live in the panel).
            breakpoint={toolbar ? 900 : isAdminColumns ? 1100 : 700}
            table={
              <div className={toolbar ? undefined : "overflow-hidden rounded-xl border border-border/80 bg-card shadow-card"}>
                <SchoolsTableShell toolbar={toolbar} list={listName}>
                  <TableHeader className={toolbar ? "[&_tr]:border-t [&_th]:h-8" : undefined}>
                    <TableRow className={toolbar ? undefined : "border-border/60 bg-muted/40 hover:bg-muted/40"}>
                      <TableHead className={cn(toolbar && "pl-4")}>School Name</TableHead>
                      <TableHead>School ID</TableHead>
                      {isAdminColumns ? (
                        <>
                          {show("region") ? <TableHead>Region</TableHead> : null}
                          {show("division") ? <TableHead>Division</TableHead> : null}
                          {show("users") ? <TableHead numeric>Users</TableHead> : null}
                          {show("learners") ? <TableHead numeric>Learners</TableHead> : null}
                        </>
                      ) : (
                        <>
                          {showDistrictColumn && show("district") ? <TableHead>District</TableHead> : null}
                          {toolbar && show("users") ? <TableHead numeric>Users</TableHead> : null}
                          {toolbar && show("learners") ? <TableHead numeric>Learners</TableHead> : null}
                        </>
                      )}
                      <TableHead className={cn(toolbar && "pr-4")}>Status</TableHead>
                      {toolbar ? null : (
                        <TableHead>
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {optimisticSchools.map((school) => (
                      <TableRow
                        key={school.id}
                        className={cn(select && "cursor-pointer")}
                        data-state={selected?.id === school.id ? "selected" : undefined}
                        onClick={select ? () => select(school) : undefined}
                      >
                        <TableCell className={cn("max-w-[22rem]", toolbar && "pl-4")}>
                          <div className="flex min-w-0 items-center gap-2">
                            {select ? (
                              // The keyboard way to pick the row; the click bubbles to it.
                              <button
                                type="button"
                                aria-pressed={selected?.id === school.id}
                                title={school.name}
                                className="block min-w-0 truncate rounded-sm text-left font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                {school.name}
                              </button>
                            ) : (
                              <PrefetchLink
                                href={detailHref(school.id)}
                                title={school.name}
                                className="min-w-0 truncate font-medium underline-offset-4 hover:underline"
                              >
                                {school.name}
                              </PrefetchLink>
                            )}
                            {school.isDemo ? <DemoChip /> : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <code className="rounded bg-muted px-1 py-0.5 text-xs tabular-nums">
                            {school.schoolIdCode}
                          </code>
                        </TableCell>
                        {isAdminColumns ? (
                          <>
                            {show("region") ? (
                              <TableCell className="text-muted-foreground">
                                {school.region || <NoValue />}
                              </TableCell>
                            ) : null}
                            {show("division") ? (
                              <TableCell className="text-muted-foreground">
                                {school.division || <NoValue />}
                              </TableCell>
                            ) : null}
                            {show("users") ? <TableCell numeric>{(school.users ?? 0).toLocaleString()}</TableCell> : null}
                            {show("learners") ? <TableCell numeric>{(school.learners ?? 0).toLocaleString()}</TableCell> : null}
                          </>
                        ) : (
                          <>
                            {showDistrictColumn && show("district") ? (
                              <TableCell className="text-muted-foreground">
                                {school.district || <NoValue />}
                              </TableCell>
                            ) : null}
                            {toolbar && show("users") ? <TableCell numeric>{(school.users ?? 0).toLocaleString()}</TableCell> : null}
                            {toolbar && show("learners") ? <TableCell numeric>{(school.learners ?? 0).toLocaleString()}</TableCell> : null}
                          </>
                        )}
                        <TableCell className={cn(toolbar && "pr-4")}>
                          <SchoolStatusBadge active={school.isActive} />
                        </TableCell>
                        {toolbar ? null : (
                          <TableCell>
                            <RowActions>{schoolActions(school, false)}</RowActions>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </SchoolsTableShell>
              </div>
            }
            stacked={
              <div className={toolbar ? undefined : "overflow-hidden rounded-xl border border-border/80 bg-card shadow-card"}>
                <StackedList aria-label="Schools">
                  {optimisticSchools.map((school) => (
                    <StackedRow
                      key={school.id}
                      title={school.name}
                      href={select ? undefined : detailHref(school.id)}
                      onSelect={select ? () => select(school) : undefined}
                      selected={selected?.id === school.id}
                      value={
                        isAdminColumns ? (
                          <>
                            {(school.learners ?? 0).toLocaleString()}
                            <span className="ml-1 text-xs font-normal text-muted-foreground">
                              learners
                            </span>
                          </>
                        ) : undefined
                      }
                      state={<SchoolStatusBadge active={school.isActive} />}
                      meta={
                        <>
                          {school.isDemo ? <DemoChip /> : null}
                          <span className="tabular-nums">ID {school.schoolIdCode}</span>
                          {showDistrictColumn && !isAdminColumns && school.district ? (
                            <span>{school.district}</span>
                          ) : null}
                        </>
                      }
                      details={toolbar ? undefined : [
                        ...(isAdminColumns
                          ? [
                              { label: "Region", value: school.region || <NoValue /> },
                              { label: "Division", value: school.division || <NoValue /> },
                              { label: "Users", value: (school.users ?? 0).toLocaleString() },
                            ]
                          : []),
                        {
                          label: "Actions",
                          value: (
                            <div className="flex flex-wrap items-center gap-1">
                              {schoolActions(school, true)}
                            </div>
                          ),
                        },
                      ]}
                    />
                  ))}
                </StackedList>
              </div>
            }
          />
        )}
      </TableFloor>
      </ListBusyRegion>

      {toolbar ? (
        list.totalCount > 0 ? (
          <ListPager
            basePath={basePath}
            page={list.page}
            pageSize={list.pageSize}
            totalPages={list.totalPages}
            totalCount={list.totalCount}
            noun="schools"
            part="count"
          />
        ) : null
      ) : list.totalPages > 1 ? (
        <SchoolsPager
          list={list}
          hrefFor={(l, page) => hrefFor(l, page, basePath)}
        />
      ) : null}
    </div>
      {toolbar ? (
        <div className="min-w-0 lg:col-span-3 lg:self-stretch">
          <SchoolSidePanel
            school={selected}
            badges={
              selected ? (
                <>
                  <SchoolStatusBadge active={selected.isActive} />
                  {selected.isDemo ? <DemoChip /> : null}
                </>
              ) : null
            }
            actions={selected ? schoolActions(selected, true) : null}
            onClose={() => setSelectedId(null)}
          />
        </div>
      ) : null}
    </div>
  );
}
