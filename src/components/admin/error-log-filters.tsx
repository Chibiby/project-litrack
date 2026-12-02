"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Label } from "@/components/ui/label";
import { SearchInput } from "@/components/ui/search-input";
import { FilterMenu } from "@/components/ui/filter-menu";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  LIST_TOOLBAR_FILTER,
  LIST_TOOLBAR_SEARCH,
  LIST_TOOLBAR_SEARCH_INPUT,
} from "@/components/admin/management/list-toolbar";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ERROR_LOG_WINDOWS } from "@/lib/admin/error-log";

const ANY = "any";

/**
 * Writes the same query shape `parseErrorLogParams` reads, so the `?ref=` link
 * in an alert email lands on exactly this view.
 */
export function ErrorLogFilters({
  refFilter: initialRef,
  code,
  severity,
  window: initialWindow,
}: {
  refFilter: string | null;
  code: string | null;
  severity: string | null;
  window: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [refValue, setRefValue] = useState(initialRef ?? "");

  const apply = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    // New filters make the old page number meaningless: back to page 1.
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (!value || value === ANY) next.delete(key);
      else next.set(key, value);
    }
    startTransition(() => router.push(`/admin/errors?${next.toString()}`));
  };

  const [pushedRef, setPushedRef] = useState<string | null>(initialRef);
  const searchNow = (value: string) => {
    const term = value.trim() || null;
    if (term === pushedRef) return;
    setPushedRef(term);
    apply({ ref: term });
  };

  return (
    <form
      className="flex flex-wrap items-center gap-3"
      onSubmit={(event) => event.preventDefault()}
    >
      {/* One joined toolbar: the reference search, then Filter (Severity, Period). */}
      <TooltipProvider delayDuration={300}>
      <ButtonGroup className="min-w-0 shrink">
        <SearchInput
          id="error-ref"
          label="Reference"
          value={refValue}
          onValueChange={setRefValue}
          onDebouncedChange={searchNow}
          placeholder="Reference, e.g. E-7K2P9QXM"
          className={LIST_TOOLBAR_SEARCH}
          inputClassName={cn(LIST_TOOLBAR_SEARCH_INPUT, "font-mono")}
        />

      <FilterMenu
        activeCount={severity ? 1 : 0}
        title="Filter"
        icon={Filter}
        tooltip="Filter the list"
        className={LIST_TOOLBAR_FILTER}
      >
      <div className="space-y-2">
        <Label htmlFor="error-severity">Severity</Label>
        <Select
          value={severity ?? ANY}
          onValueChange={(value) => apply({ severity: value })}
          disabled={pending}
        >
          <SelectTrigger id="error-severity" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any severity</SelectItem>
            <SelectItem value="system">System</SelectItem>
            <SelectItem value="security">Security</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="error-window">Period</Label>
        <Select
          value={initialWindow}
          onValueChange={(value) => apply({ window: value })}
          disabled={pending}
        >
          <SelectTrigger id="error-window" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.keys(ERROR_LOG_WINDOWS).map((key) => (
              <SelectItem key={key} value={key}>
                Last {key}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      </FilterMenu>
      </ButtonGroup>
      </TooltipProvider>

      {initialRef || code || severity ? (
        <Button
          type="button"
          variant="ghost"
          className="h-11 lg:h-9"
          disabled={pending}
          onClick={() => {
            setRefValue("");
            setPushedRef(null);
            apply({ ref: null, code: null, severity: null, schoolId: null });
          }}
        >
          Clear
        </Button>
      ) : null}
    </form>
  );
}
