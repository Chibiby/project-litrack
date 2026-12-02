"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Surface } from "@/components/ui/surface";
import { Label } from "@/components/ui/label";
import { SearchInput } from "@/components/ui/search-input";
import { FilterMenu } from "@/components/ui/filter-menu";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  LIST_TOOLBAR_FILTER,
  LIST_TOOLBAR_SEARCH,
  LIST_TOOLBAR_SEARCH_INPUT,
} from "@/components/admin/management/list-toolbar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/dashboard/empty-state";
import { ListBusyRegion } from "@/components/loading/list-busy-region";
import { TableSectionSkeleton } from "@/components/loading/table-section-skeleton";
import { ListNavigationProvider } from "@/components/nav/list-navigation";
import { DeletedLearnersTable } from "@/components/admin/deleted-records-tables";
import { RecordsPager } from "@/components/admin/records-pager";
import type { DeletedLearnersPage } from "@/lib/learners/deleted-learners";

const ANY_SCHOOL = "any";

/**
 * The district Deleted learners page: School / Search filters, the list, and
 * a numbered pager with rows per page. Super Admins see the same list as a
 * tab of Monitoring → Deleted Records.
 */
export function DeletedLearnersView({
  data,
  filters,
  showDistrict,
  basePath,
  pageSize,
}: {
  data: DeletedLearnersPage;
  filters: { school: string; q: string };
  /** Admins over more than one district also see each school's district. */
  showDistrict: boolean;
  basePath: string;
  pageSize: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q);
  const [pushedQ, setPushedQ] = useState(filters.q);
  const [goneIds, setGoneIds] = useState<ReadonlySet<string>>(() => new Set());

  const rows = data.rows.filter((row) => !goneIds.has(row.id));
  const filtered = Boolean(filters.school || filters.q);

  const apply = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (!value || value === ANY_SCHOOL) next.delete(key);
      else next.set(key, value);
    }
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.push(qs ? `${basePath}?${qs}` : basePath));
  };

  const searchNow = (value: string) => {
    const term = value.trim();
    if (term === pushedQ) return;
    setPushedQ(term);
    apply({ q: term || null });
  };

  return (
    <div className="space-y-6">
      <Surface as="section" aria-label="Filters" className="rounded-lg p-3 sm:p-4">
        <form
          className="flex flex-wrap items-center gap-3"
          onSubmit={(event) => event.preventDefault()}
        >
          {/* One joined toolbar: search, then Filter (School). */}
          <TooltipProvider delayDuration={300}>
            <ButtonGroup className="min-w-0 shrink">
              <SearchInput
                id="deleted-learners-q"
                value={query}
                onValueChange={setQuery}
                onDebouncedChange={searchNow}
                resultCount={data.total}
                label="Search name"
                placeholder="Learner name…"
                className={LIST_TOOLBAR_SEARCH}
                inputClassName={LIST_TOOLBAR_SEARCH_INPUT}
              />
              <FilterMenu
                activeCount={filters.school ? 1 : 0}
                title="Filter"
                icon={Filter}
                tooltip="Filter the list"
                className={LIST_TOOLBAR_FILTER}
              >
                <div className="space-y-2">
                  <Label htmlFor="deleted-learners-school">School</Label>
                  <Select
                    value={filters.school || ANY_SCHOOL}
                    onValueChange={(value) => apply({ school: value })}
                    disabled={pending}
                  >
                    <SelectTrigger id="deleted-learners-school" className="h-11 w-full lg:h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ANY_SCHOOL}>All schools</SelectItem>
                      {data.schools.map((school) => (
                        <SelectItem key={school.id} value={school.id}>
                          {school.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </FilterMenu>
            </ButtonGroup>
          </TooltipProvider>

          {filtered ? (
            <Button
              type="button"
              variant="ghost"
              className="h-11 lg:h-9"
              disabled={pending}
              onClick={() => {
                setQuery("");
                setPushedQ("");
                apply({ school: null, q: null });
              }}
            >
              Clear filters
            </Button>
          ) : null}
        </form>
      </Surface>

      <ListNavigationProvider>
        <Surface as="section" aria-label="Deleted learners" className="min-w-0 space-y-3 rounded-lg p-4 sm:p-5">
          <ListBusyRegion
            label="deleted learners"
            skeleton={<TableSectionSkeleton rows={8} columns={7} showToolbar={false} />}
          >
            {rows.length === 0 ? (
              <EmptyState
                title={filtered ? "No deleted learners match" : "No deleted learners"}
                description={
                  filtered
                    ? "Try a different name or school, or clear the filters."
                    : "Learners removed by teachers move here 30 days after removal."
                }
                icon={UserX}
              />
            ) : (
              <DeletedLearnersTable
                rows={rows}
                showDistrict={showDistrict}
                onGone={(id) => setGoneIds((prev) => new Set(prev).add(id))}
              />
            )}
          </ListBusyRegion>
          <RecordsPager
            basePath={basePath}
            page={data.page}
            totalPages={data.pages}
            totalCount={data.total}
            pageSize={pageSize}
            noun="deleted learners"
            idPrefix="deleted-learners"
          />
        </Surface>
      </ListNavigationProvider>
    </div>
  );
}
