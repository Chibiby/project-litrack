"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { SearchInput } from "@/components/ui/search-input";
import { FilterMenu } from "@/components/ui/filter-menu";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  LIST_TOOLBAR_FILTER,
  LIST_TOOLBAR_SEARCH,
  LIST_TOOLBAR_SEARCH_INPUT,
  ListSortButton,
} from "@/components/admin/management/list-toolbar";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
 * Search box, contextual filters and sort for one server-paginated list, as
 * one joined toolbar: search, then Filter (every filter), Sort, and the
 * list's own toolbar (owner decision 2026-12-02). Every value lives in the
 * URL; any change drops `page` so the list starts over at page 1. Must render
 * inside a `ListNavigationProvider`.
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
  /** No longer read: the joined toolbar keeps the search label for screen readers only. */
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
  const activeFieldCount = fields.filter((f) => f.value).length;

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

  return (
    <div className="space-y-3">
      <div className="flex flex-nowrap items-end gap-3">
        {/* One control: the search box is the group's first segment, then
            Filter, Sort and the list's toolbar (owner decisions 2026-11-27,
            2026-12-02). The label stays for screen readers only, since a
            visible one would break the joined row. */}
        <TooltipProvider delayDuration={300}>
          <ButtonGroup className="min-w-0 shrink">
            <SearchInput
              id={`${basePath.replaceAll("/", "-")}-q`}
              value={query}
              onValueChange={setQuery}
              onDebouncedChange={searchNow}
              resultCount={resultCount}
              label={searchLabel}
              placeholder={searchPlaceholder}
              className={LIST_TOOLBAR_SEARCH}
              inputClassName={LIST_TOOLBAR_SEARCH_INPUT}
            />
            {beforeFilter}
            {fields.length > 0 ? (
              <FilterMenu
                activeCount={activeFieldCount}
                title="Filter"
                icon={Filter}
                tooltip="Filter the list"
                className={LIST_TOOLBAR_FILTER}
              >
                {fieldControls}
              </FilterMenu>
            ) : null}
            {/* A list with its own toolbar sorts from there. */}
            {sort && !toolbar ? (
              <ListSortButton
                value={sort.value}
                options={sort.options}
                // The applied search rides along even when the URL lacks it.
                onValueChange={(value) => apply({ sort: value, q: q || null })}
                disabled={pending}
              />
            ) : null}
            {toolbar}
          </ButtonGroup>
        </TooltipProvider>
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
