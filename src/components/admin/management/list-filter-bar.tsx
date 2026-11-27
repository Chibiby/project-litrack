"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { SEARCH_BAR_WIDTH, SearchInput } from "@/components/ui/search-input";
import { FilterMenu } from "@/components/ui/filter-menu";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ButtonGroup } from "@/components/ui/button-group";
import { GLASS_BUTTON, GLASS_FIELD, GLASS_FIELD_FOCUS } from "@/components/ui/glass-field";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SortSelect } from "@/components/ui/sort-select";
import { useListNavigate, useListPending } from "@/components/nav/list-navigation";
import type { SortOption } from "@/lib/sort/registry";

const ANY = "any";

export type ListFilterOption = { value: string; label: string; hint?: string };

/** One URL-backed filter. The server page builds these; the bar only renders them. */
export type ListFilterField = {
  /** URL search param this filter writes. */
  key: string;
  label: string;
  /** Label of the "no filter" choice, e.g. "All districts". */
  allLabel: string;
  value: string;
  options: ListFilterOption[];
  /** Params cleared when this one changes — a school pick drops a stale section. */
  clears?: readonly string[];
  /** Set when the filter cannot be used yet; the field is disabled and shows this. */
  disabledReason?: string;
  /** One short line under the field, e.g. how it differs from a nearby card. */
  help?: string;
  /** A type-to-search picker for long lists (schools, sections). */
  searchable?: boolean;
};

/** "District: Koronadal", "Search: “ana”" — what is narrowing the list right now. */
export function describeActiveFilters(fields: ListFilterField[], q: string): string[] {
  const parts: string[] = [];
  for (const field of fields) {
    if (!field.value) continue;
    const option = field.options.find((o) => o.value === field.value);
    parts.push(`${field.label}: ${option?.label ?? field.value}`);
  }
  if (q) parts.push(`Search: “${q}”`);
  return parts;
}

/**
 * Search box, contextual filters and sort for one server-paginated list. With
 * more than one filter, the filters and the sort sit behind one Filters button
 * beside the search box (owner rule, 2026-11-23); one filter stays in view. Every
 * value lives in the URL; any change drops `page` so the list starts over at
 * page 1. Must render inside a `ListNavigationProvider`.
 *
 * The search box keeps its own text and only adopts the URL's `q` when it did
 * not send it — adopting our own debounced term back would erase characters
 * typed while the request was in flight. Pages leave `q` out of their Suspense
 * `listKey` for the same reason: a remount would drop the box's focus.
 */
export function ListFilterBar<K extends string>({
  basePath,
  q,
  resultCount,
  searchLabel,
  searchPlaceholder,
  fields,
  sort,
  keepParams = [],
  labelVisible = true,
  toolbar,
  beforeFilter,
}: {
  /** Group segments between the search box and Filter, such as an add button. */
  beforeFilter?: ReactNode;
  /**
   * Sort, columns and more (`ListToolbarControls`). With it, the filters sit
   * behind a Filter button joined to these in one button group, and the sort
   * lives in the toolbar instead of the filter menu (owner decision 2026-11-27).
   */
  toolbar?: ReactNode;
  /** Show the search label above the box; off when a heading beside it already names the list. */
  labelVisible?: boolean;
  /** Params that survive "Clear filters" — a Super Admin's `schoolId` view context. */
  keepParams?: readonly string[];
  basePath: string;
  q: string;
  resultCount: number;
  searchLabel: string;
  searchPlaceholder: string;
  fields: ListFilterField[];
  sort?: { value: K; options: readonly SortOption<K>[] };
}) {
  const searchParams = useSearchParams();
  const navigate = useListNavigate();
  const pending = useListPending();
  const [query, setQuery] = useState(q);
  const [prevQ, setPrevQ] = useState(q);
  const [pushedQ, setPushedQ] = useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    if (q !== pushedQ) {
      setQuery(q);
      setPushedQ(q);
    }
  }

  const apply = (changes: Record<string, string | null>, clears: readonly string[] = []) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const key of clears) next.delete(key);
    for (const [key, value] of Object.entries(changes)) {
      if (!value || value === ANY) next.delete(key);
      else next.set(key, value);
    }
    next.delete("page");
    const qs = next.toString();
    navigate(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
  };

  const searchNow = (value: string) => {
    const term = value.trim();
    if (term === pushedQ) return;
    setPushedQ(term);
    apply({ q: term || null });
  };

  const clearAll = () => {
    setQuery("");
    setPushedQ("");
    const kept = new URLSearchParams();
    for (const key of ["sort", "size", ...keepParams]) {
      const value = searchParams.get(key);
      if (value) kept.set(key, value);
    }
    const qs = kept.toString();
    navigate(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
  };

  const active = describeActiveFilters(fields, q);
  const sortParams: Record<string, string | undefined> = { q: q || undefined };
  for (const field of fields) sortParams[field.key] = field.value || undefined;
  const inMenu = fields.length > 1 || Boolean(toolbar);
  const activeFieldCount = fields.filter((f) => f.value).length;

  const sortControl = sort ? (
    <SortSelect
      mode="link"
      id={`${basePath.replaceAll("/", "-")}-sort`}
      basePath={basePath}
      value={sort.value}
      options={sort.options}
      searchParams={sortParams}
    />
  ) : null;

  const fieldControls = (
    <>
          {fields.map((field) => {
            const id = `filter-${field.key}`;
            const hintId = `${id}-hint`;
            const disabled = pending || Boolean(field.disabledReason);
            const hint = field.disabledReason ?? field.help;
            return (
              <div key={field.key} className="min-w-0 space-y-1.5">
                <Label htmlFor={id} className="text-xs font-medium">
                  {field.label}
                </Label>
                {field.searchable ? (
                  <SearchableSelect
                    id={id}
                    chevron="down"
                    value={field.value}
                    onValueChange={(value) => apply({ [field.key]: value || null }, field.clears)}
                    options={[{ value: "", label: field.allLabel }, ...field.options]}
                    placeholder={field.allLabel}
                    searchPlaceholder={`Search ${field.label.toLowerCase()}…`}
                    emptyMessage={`No ${field.label.toLowerCase()} matches.`}
                    disabled={disabled}
                  />
                ) : (
                  <Select
                    value={field.value || ANY}
                    onValueChange={(value) => apply({ [field.key]: value }, field.clears)}
                    disabled={disabled}
                  >
                    <SelectTrigger
                      id={id}
                      className="h-11 w-full lg:h-9"
                      aria-describedby={hint ? hintId : undefined}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ANY}>{field.allLabel}</SelectItem>
                      {field.options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {hint ? (
                  <p id={hintId} className="text-xs text-muted-foreground">
                    {hint}
                  </p>
                ) : null}
              </div>
            );
          })}
    </>
  );

  const searchBox = (className: string, inputClassName?: string) => (
    <SearchInput
      id={`${basePath.replaceAll("/", "-")}-q`}
      value={query}
      onValueChange={setQuery}
      onDebouncedChange={searchNow}
      resultCount={resultCount}
      label={searchLabel}
      labelVisible={labelVisible}
      placeholder={searchPlaceholder}
      className={className}
      inputClassName={inputClassName}
    />
  );

  return (
    <div className="space-y-3">
      {/* With a Filters menu, the box and the button share one row even on a phone. */}
      <div className={cn("flex items-end gap-3", inMenu ? "flex-nowrap" : "flex-wrap")}>
        {toolbar ? (
          // One control: the search box is the group's first segment, then
          // Filter and the list's toolbar (owner decision 2026-11-27).
          <TooltipProvider delayDuration={300}>
            <ButtonGroup className="min-w-0 shrink">
              {searchBox(
                // Short at rest; widens while focused or holding text, never past 20rem.
                "relative w-52 min-w-0 shrink transition-[width] duration-base ease-standard focus-within:z-10 focus-within:w-80 has-[input:not(:placeholder-shown)]:w-80 motion-reduce:transition-none",
                cn(
                  // Smaller type beside the table; a long placeholder ends in "…".
                  "truncate rounded-l-lg rounded-r-none shadow-none ring-0 lg:text-xs",
                  GLASS_FIELD,
                  GLASS_FIELD_FOCUS
                )
              )}
              {beforeFilter}
              {fields.length > 0 ? (
                <FilterMenu
                  activeCount={activeFieldCount}
                  title="Filter"
                  icon={Filter}
                  tooltip="Filter the list"
                  className={cn(GLASS_FIELD, GLASS_BUTTON, "px-3")}
                >
                  {fieldControls}
                </FilterMenu>
              ) : null}
              {toolbar}
            </ButtonGroup>
          </TooltipProvider>
        ) : inMenu ? (
          <>
            {searchBox("min-w-0 flex-1 sm:max-w-sm")}
            <FilterMenu activeCount={activeFieldCount}>
              {fieldControls}
              {sortControl}
            </FilterMenu>
          </>
        ) : (
          <>
            {searchBox(SEARCH_BAR_WIDTH)}
            {fields.length === 1 ? (
              <div className="w-full sm:w-56">{fieldControls}</div>
            ) : null}
            {sortControl ? <div className="w-full sm:w-56">{sortControl}</div> : null}
          </>
        )}
      </div>

      {active.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Filtered by</span>
          {active.map((part) => (
            <span
              key={part}
              className="max-w-full truncate rounded-full border border-border/80 bg-muted/60 px-2.5 py-1"
            >
              {part}
            </span>
          ))}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-11 lg:h-9"
            disabled={pending}
            onClick={clearAll}
          >
            <X aria-hidden /> Clear filters
          </Button>
        </div>
      ) : null}
    </div>
  );
}
