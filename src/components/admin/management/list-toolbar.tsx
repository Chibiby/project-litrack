"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, Columns3, Download, Ellipsis, ListOrdered, Loader2, Rows2, Rows3, Rows4 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";
import { useDensityFlip } from "@/components/ui/use-density-flip";
import { Tip } from "@/components/ui/tip";
import { GLASS_BUTTON, GLASS_FIELD } from "@/components/ui/glass-field";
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
  type ListDensity,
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

// The icon shows the spacing in use: more lines, tighter rows.
const DENSITY_OPTIONS: { value: ListDensity; label: string; icon: typeof Rows3 }[] = [
  { value: "compact", label: "Compact", icon: Rows4 },
  { value: "default", label: "Default", icon: Rows3 },
  { value: "comfortable", label: "Comfortable", icon: Rows2 },
];

/** Row spacing: two rules with a two-headed arrow between them. */
function RowSpacingIcon({ className }: { className?: string }) {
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
      <path d="m9 10 3-3 3 3" />
      <path d="m9 14 3 3 3-3" />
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
export function ListTable({ list, children }: { list?: string; children: ReactNode }) {
  const density = useSyncExternalStore(
    subscribeListViewPrefs,
    () => (list ? getListViewPrefs(list).density : undefined) ?? "default",
    () => "default" as const
  );
  const ref = useRef<HTMLTableElement>(null);
  useDensityFlip(ref, density);
  return (
    <Table ref={ref} density={density}>
      {children}
    </Table>
  );
}

const TRIGGER = cn("h-11 gap-2 px-3 max-sm:w-11 max-sm:px-0 lg:h-9", GLASS_FIELD, GLASS_BUTTON);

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
  /** Builds the spreadsheet of the list as filtered now (every page). */
  onExport: (params: Record<string, string>) => Promise<ListExportResult>;
}) {
  const searchParams = useSearchParams();
  const navigate = useListNavigate();
  const pending = useListPending();
  const prefs = useListViewPrefs(list);
  const [exporting, setExporting] = useState(false);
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

  const sortLabel = sort?.options.find((o) => o.value === sort.value)?.label;
  const density = prefs.density ?? "default";
  const densityOption = DENSITY_OPTIONS.find((o) => o.value === density) ?? DENSITY_OPTIONS[1];
  const densityLabel = densityOption.label;
  const hiddenCount = prefs.hidden.filter((h) => columns.some((c) => c.key === h)).length;

  return (
    <>
      {sort ? (
        <DropdownMenu>
          <Tip label={sortLabel ? `Sort: ${sortLabel}` : "Sort"}>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={TRIGGER}
                aria-label={sortLabel ? `Sort: ${sortLabel}` : "Sort"}
                disabled={pending}
              >
                <ArrowUpDown className="size-4" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
          </Tip>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>Sort by</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={sort.value}
              onValueChange={(value) => go({ sort: value })}
            >
              {sort.options.map((option) => (
                <DropdownMenuRadioItem key={option.value} value={option.value}>
                  {option.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}

      <DropdownMenu>
        <Tip label={`Row spacing: ${densityLabel}`}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={TRIGGER}
              aria-label={`Row spacing: ${densityLabel}`}
            >
              <RowSpacingIcon className="size-4" />
            </Button>
          </DropdownMenuTrigger>
        </Tip>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuLabel>Row spacing</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={density}
            onValueChange={(value) => setListDensity(list, value as ListDensity)}
          >
            {DENSITY_OPTIONS.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value} className="gap-2">
                <option.icon className="size-4" aria-hidden />
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <Tip label={hiddenCount ? `Show or hide columns (${hiddenCount} hidden)` : "Show or hide columns"}>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className={TRIGGER}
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
          <Button type="button" variant="outline" className={TRIGGER} aria-label="More options">
            {exporting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Ellipsis className="size-4" aria-hidden />
            )}
          </Button>
        </DropdownMenuTrigger>
        </Tip>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem disabled={exporting} onSelect={() => void runExport()}>
            <Download className="size-4" aria-hidden />
            Export to Excel
          </DropdownMenuItem>
          <DropdownMenuSeparator />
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
