"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, Columns3, Download, Ellipsis, ListOrdered, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { useDensityFlip } from "@/components/ui/use-density-flip";
import { Tip } from "@/components/ui/tip";
import { GLASS_BUTTON, GLASS_FIELD, GLASS_FIELD_FOCUS } from "@/components/ui/glass-field";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useListNavigate, useListPending } from "@/components/nav/list-navigation";
import { callAction } from "@/lib/ui/call-action";
import { toastFailure } from "@/lib/ui/toast-failure";
import {
  PAGE_SIZE_PARAM,
  pageSizeOptions,
  getListViewPrefs,
  serverListViewPrefs,
  setListDensity,
  setListPageSize,
  subscribeListViewPrefs,
  toggleListColumn,
  type ListViewPrefs,
} from "@/lib/ui/list-view-prefs";
import type { SortOption } from "@/lib/sort/registry";
import type { ActionFailure } from "@/lib/errors/result";

/** A column a person may hide. The identity column is never listed. */
export type ListColumn = { key: string; label: string };

export type ListExportResult = { ok: true; data: { base64: string; filename: string } } | ActionFailure;

/** This list's rows-per-page and hidden columns (see `list-view-prefs`). */
export function useListViewPrefs(list: string): ListViewPrefs {
  return useSyncExternalStore(
    subscribeListViewPrefs,
    () => getListViewPrefs(list),
    serverListViewPrefs
  );
}

/**
 * How long a row spacing click locks the toggle: the rows glide for 240ms
 * (`useDensityFlip`), and a click inside that window is ignored, so rapid
 * clicks cannot stack switches mid-glide.
 */
const DENSITY_TOGGLE_LOCK_MS = 320;

/**
 * Row spacing: two rules with a two-headed arrow between them. The arrows
 * point out at default spacing and in when compact.
 */
function RowSpacingIcon({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M4 3h16" />
      <path d="M4 21h16" />
      <path d="M12 7v10" />
      {compact ? (
        <>
          <path d="m9 4 3 3 3-3" />
          <path d="m9 20 3-3 3 3" />
        </>
      ) : (
        <>
          <path d="m9 10 3-3 3 3" />
          <path d="m9 14 3 3 3-3" />
        </>
      )}
    </svg>
  );
}

const NO_HIDDEN: readonly string[] = [];

/**
 * This list's hidden columns only. A row spacing change leaves the array as
 * it was, so a list that reads its columns here does not re-render when the
 * spacing changes — only `ListTable` does.
 */
export function useListHiddenColumns(list: string): readonly string[] {
  return useSyncExternalStore(
    subscribeListViewPrefs,
    () => getListViewPrefs(list).hidden,
    () => NO_HIDDEN
  );
}

/**
 * The list's `<Table>` at the row spacing picked in its toolbar. It reads
 * the spacing itself, so a change re-renders this element and not the rows
 * inside it (they arrive as the same children), and `useDensityFlip` slides
 * the rows to their new places. Without `list`, the table keeps the default
 * spacing.
 */
export function ListTable({ list, label, children }: { list?: string; label?: string; children: ReactNode }) {
  const density = useSyncExternalStore(
    subscribeListViewPrefs,
    () => (list ? getListViewPrefs(list).density : undefined) ?? "default",
    () => "default" as const
  );
  const ref = useRef<HTMLTableElement>(null);
  useDensityFlip(ref, density);
  return (
    <Table ref={ref} density={density} aria-label={label}>
      {children}
    </Table>
  );
}

/** The look of every button in a list toolbar group. */
export const LIST_TOOLBAR_BUTTON = cn("h-11 gap-2 px-3 max-sm:w-11 max-sm:px-0 lg:h-9", GLASS_FIELD, GLASS_BUTTON);

/**
 * The search box as the first segment of a list toolbar group (`className` of
 * `SearchInput`): short at rest, widens while focused or holding text, never
 * past 20rem.
 */
export const LIST_TOOLBAR_SEARCH =
  "relative w-52 min-w-0 shrink transition-[width] duration-base ease-standard focus-within:z-10 focus-within:w-80 has-[input:not(:placeholder-shown)]:w-80 motion-reduce:transition-none";

/** The search field inside that segment (`inputClassName`); a long placeholder ends in "…". */
export const LIST_TOOLBAR_SEARCH_INPUT = cn(
  "truncate rounded-l-lg rounded-r-none shadow-none ring-0 lg:text-xs",
  GLASS_FIELD,
  GLASS_FIELD_FOCUS
);

/** The Filter trigger (`FilterMenu` className) inside a list toolbar group. */
export const LIST_TOOLBAR_FILTER = cn(GLASS_FIELD, GLASS_BUTTON, "px-3");

/** A Sort segment for a list toolbar group: an icon button opening the sort choices. */
export function ListSortButton<K extends string>({
  value,
  options,
  onValueChange,
  disabled,
}: {
  value: K;
  options: readonly SortOption<K>[];
  onValueChange: (value: K) => void;
  disabled?: boolean;
}) {
  const label = options.find((o) => o.value === value)?.label;
  const name = label ? `Sort: ${label}` : "Sort";
  return (
    <DropdownMenu>
      <Tip label={name}>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" className={LIST_TOOLBAR_BUTTON} aria-label={name} disabled={disabled}>
            <ArrowUpDown className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => {
            const picked = options.find((o) => o.value === next);
            if (picked) onValueChange(picked.value);
          }}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The "More options" (⋯) segment of a list toolbar group, holding Export
 * (owner decision 2026-12-02: export lives here, never as its own button).
 * `children` adds further menu items after Export. For a list whose rows are
 * already in the browser; server-paginated lists get it from
 * `ListToolbarControls`.
 */
export function ListMoreMenu({
  onExport,
  exporting = false,
  exportDisabled,
  exportLabel = "Export to Excel",
  children,
}: {
  onExport?: () => void;
  exporting?: boolean;
  exportDisabled?: boolean;
  exportLabel?: string;
  children?: ReactNode;
}) {
  return (
    <DropdownMenu>
      <Tip label={onExport ? "Export and more" : "More options"}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className={LIST_TOOLBAR_BUTTON}
            aria-label={exporting ? "More options, export preparing" : "More options"}
            aria-busy={exporting || undefined}
          >
            {exporting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Ellipsis className="size-4" aria-hidden />
            )}
          </Button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="w-56">
        {onExport ? (
          <DropdownMenuItem disabled={exportDisabled || exporting} onSelect={onExport}>
            <Download className="size-4" aria-hidden />
            {exportLabel}
          </DropdownMenuItem>
        ) : null}
        {onExport && children ? <DropdownMenuSeparator /> : null}
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The row-spacing segment: one click switches Default and Compact. */
export function ListDensityToggle({
  compact,
  onToggle,
  className,
}: {
  compact: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <Tip label={compact ? "Row spacing: Compact. Click for default" : "Row spacing: Default. Click for compact"}>
      <Button
        type="button"
        variant="outline"
        className={cn(LIST_TOOLBAR_BUTTON, compact && "bg-accent text-accent-foreground", className)}
        aria-label="Compact rows"
        aria-pressed={compact}
        onClick={onToggle}
      >
        <RowSpacingIcon className="size-4" compact={compact} />
      </Button>
    </Tip>
  );
}

/** The Columns segment for a list whose column visibility is local state. */
export function ListColumnsMenu({
  columns,
  hidden,
  onToggle,
  className,
}: {
  columns: readonly ListColumn[];
  hidden: readonly string[];
  onToggle: (key: string) => void;
  className?: string;
}) {
  const hiddenCount = hidden.filter((h) => columns.some((c) => c.key === h)).length;
  return (
    <DropdownMenu>
      <Tip label={hiddenCount ? `Show or hide columns (${hiddenCount} hidden)` : "Show or hide columns"}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className={cn(LIST_TOOLBAR_BUTTON, className)}
            aria-label={hiddenCount ? `Columns, ${hiddenCount} hidden` : "Columns"}
          >
            <Columns3 className="size-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
      </Tip>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Show columns</DropdownMenuLabel>
        {columns.map((column) => (
          <DropdownMenuCheckboxItem
            key={column.key}
            checked={!hidden.includes(column.key)}
            onSelect={(e) => e.preventDefault()}
            onCheckedChange={() => onToggle(column.key)}
          >
            {column.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function downloadXlsx(base64: string, filename: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Sort, Columns and More (export, rows per page): the controls that sit in
 * the list's button group after its Filter button (owner decision
 * 2026-11-27). Renders the three triggers only, so the caller's
 * `ButtonGroup` joins them. Must render inside a `ListNavigationProvider`.
 */
export function ListToolbarControls<K extends string>({
  list,
  basePath,
  sort,
  columns,
  defaultPageSize,
  noun,
  onExport,
}: {
  /** Names this list's memory of rows per page and hidden columns. */
  list: string;
  basePath: string;
  sort?: { value: K; options: readonly SortOption<K>[] };
  columns: readonly ListColumn[];
  defaultPageSize: number;
  /** Plural, lowercase: "learners". */
  noun: string;
  /** Builds the spreadsheet of the list as filtered now (every page). Leave it out for a list with no export. */
  onExport?: (params: Record<string, string>) => Promise<ListExportResult>;
}) {
  const searchParams = useSearchParams();
  const navigate = useListNavigate();
  const pending = useListPending();
  const prefs = useListViewPrefs(list);
  const [exporting, setExporting] = useState(false);
  const densityLockedUntil = useRef(0);
  const pageSize = prefs.pageSize ?? defaultPageSize;

  const go = (changes: Record<string, string | null>, replace = false) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    next.delete("page");
    const qs = next.toString();
    navigate(qs ? `${basePath}?${qs}` : basePath, { scroll: false, replace });
  };

  // Rows per page is remembered in memory only. A URL that carries a size
  // this load never chose (a hard refresh, or a new sign-in) drops it; a
  // list reopened from the menu gets the remembered size back.
  useEffect(() => {
    const urlSize = searchParams.get(PAGE_SIZE_PARAM);
    const stored = getListViewPrefs(list).pageSize;
    const wanted = stored === undefined || stored === defaultPageSize ? null : String(stored);
    if (urlSize === wanted) return;
    const next = new URLSearchParams(searchParams.toString());
    if (wanted === null) next.delete(PAGE_SIZE_PARAM);
    else next.set(PAGE_SIZE_PARAM, wanted);
    next.delete("page");
    const qs = next.toString();
    navigate(qs ? `${basePath}?${qs}` : basePath, { scroll: false, replace: true });
  }, [searchParams, list, defaultPageSize, basePath, navigate]);

  const choosePageSize = (size: number) => {
    setListPageSize(list, size);
    go({ [PAGE_SIZE_PARAM]: size === defaultPageSize ? null : String(size) });
  };

  const runExport = async () => {
    if (!onExport) return;
    setExporting(true);
    const id = toast.loading(`Preparing the ${noun} spreadsheet…`);
    try {
      const params: Record<string, string> = {};
      searchParams.forEach((value, key) => {
        params[key] = value;
      });
      const res = await callAction(() => onExport(params));
      if (!res.ok) {
        toast.dismiss(id);
        toastFailure(res);
        return;
      }
      downloadXlsx(res.data.base64, res.data.filename);
      toast.success("Spreadsheet downloaded", { id });
    } finally {
      setExporting(false);
    }
  };

  const compact = (prefs.density ?? "default") === "compact";
  const densityTip = compact ? "Row spacing: Compact. Click for default" : "Row spacing: Default. Click for compact";
  const toggleDensity = () => {
    const now = performance.now();
    if (now < densityLockedUntil.current) return;
    densityLockedUntil.current = now + DENSITY_TOGGLE_LOCK_MS;
    setListDensity(list, compact ? "default" : "compact");
  };
  const hiddenCount = prefs.hidden.filter((h) => columns.some((c) => c.key === h)).length;

  return (
    <>
      {sort ? (
        <ListSortButton
          value={sort.value}
          options={sort.options}
          onValueChange={(value) => go({ sort: value })}
          disabled={pending}
        />
      ) : null}

      {/* One click switches Default and Compact (owner decision 2026-11-27). */}
      <Tip label={densityTip}>
        <Button
          type="button"
          variant="outline"
          className={cn(LIST_TOOLBAR_BUTTON, compact && "bg-accent text-accent-foreground")}
          aria-label="Compact rows"
          aria-pressed={compact}
          onClick={toggleDensity}
        >
          <RowSpacingIcon className="size-4" compact={compact} />
        </Button>
      </Tip>

      <DropdownMenu>
        <Tip label={hiddenCount ? `Show or hide columns (${hiddenCount} hidden)` : "Show or hide columns"}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={LIST_TOOLBAR_BUTTON}
              aria-label={hiddenCount ? `Columns, ${hiddenCount} hidden` : "Columns"}
            >
              <Columns3 className="size-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
        </Tip>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel>Show columns</DropdownMenuLabel>
          {columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.key}
              checked={!prefs.hidden.includes(column.key)}
              // Stays open, so several columns can be switched in one go.
              onSelect={(e) => e.preventDefault()}
              onCheckedChange={() => toggleListColumn(list, column.key)}
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <Tip label="Export and rows per page">
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" className={LIST_TOOLBAR_BUTTON} aria-label="More options">
            {exporting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Ellipsis className="size-4" aria-hidden />
            )}
          </Button>
        </DropdownMenuTrigger>
        </Tip>
        <DropdownMenuContent align="end" className="w-56">
          {onExport ? (
            <>
              <DropdownMenuItem disabled={exporting} onSelect={() => void runExport()}>
                <Download className="size-4" aria-hidden />
                Export to Excel
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          ) : null}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger disabled={pending}>
              <ListOrdered className="size-4" aria-hidden />
              Rows per page
              <span className="ml-auto pl-3 text-xs tabular-nums text-muted-foreground">{pageSize}</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuRadioGroup
                value={String(pageSize)}
                onValueChange={(value) => choosePageSize(Number(value))}
              >
                {pageSizeOptions(defaultPageSize).map((size) => (
                  <DropdownMenuRadioItem key={size} value={String(size)} className="tabular-nums">
                    {size}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
