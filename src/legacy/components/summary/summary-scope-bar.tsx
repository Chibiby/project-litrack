"use client";

import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/legacy/components/ui/select";
import {
  SearchableSelect,
  type SearchableOption,
} from "@/legacy/components/ui/searchable-select";
import {
  useListNavigate,
  useListPending,
} from "@/legacy/components/nav/list-navigation";
import { cn } from "@/lib/utils";
import { NO_DISTRICT_LABEL } from "@/lib/summary/shape/rollup";
import { DEFAULT_SUMMARY_LEVEL, type SummaryLevel } from "@/lib/summary/types";
import {
  SUMMARY_SCOPE_KEYS,
  summaryHref,
  withoutListParams,
  withoutTableParams,
  type FlatSearchParams,
} from "@/components/summary/summary-href";

export type ScopeBarSchool = {
  id: string;
  name: string;
  schoolIdCode: string;
  district: string | null;
};

export type SummaryScopeBarProps = {
  basePath: string;
  searchParams: FlatSearchParams;
  level: SummaryLevel;
  district: string | null;
  schoolId: string | null;
  /** Already scoped by the server: only districts this admin may see. */
  districts: readonly string[];
  schools: readonly ScopeBarSchool[];
  /** "All my districts" for a district admin, "All districts" for the division. */
  allDistrictsLabel: string;
  /**
   * The grouping levels offered. A district admin's own summary offers
   * "By school" and "Overall" only; the division keeps "By district" too.
   */
  levels?: readonly SummaryLevel[];
  /** False hides the District select (the district admin's own summary). */
  showDistrictFilter?: boolean;
  /** Compliance facet only: pick one flag's list instead of all of them. */
  flag?: string | null;
  /** Present only for the compliance facet; renders the Flag select when set. */
  flagOptions?: readonly { id: string; label: string }[];
};

const LEVELS: { id: SummaryLevel; label: string }[] = [
  { id: "school", label: "By school" },
  { id: "district", label: "By district" },
  { id: "overall", label: "Overall" },
];

/** Radix Select cannot hold an empty item value. */
const ALL = "__all__";

/**
 * Which schools the figures cover and how the rows are grouped. Every choice
 * is a URL change, so a view can be bookmarked or shared, and the page stays
 * a server render. Bare controls: the facet view's toolbar card owns the
 * chrome, so the period controls can share the same card.
 */
export function SummaryScopeBar({
  basePath,
  searchParams,
  level,
  district,
  schoolId,
  districts,
  schools,
  allDistrictsLabel,
  levels,
  showDistrictFilter = true,
  flag = null,
  flagOptions,
}: SummaryScopeBarProps) {
  const navigate = useListNavigate();
  const pending = useListPending();

  const schoolsInDistrict = district
    ? schools.filter((s) => s.district === district)
    : schools;
  const schoolOptions: SearchableOption[] = [
    {
      value: ALL,
      label: district ? `All schools in ${district}` : "All schools",
    },
    ...schoolsInDistrict.map((s) => ({
      value: s.id,
      label: s.name,
      hint: `${s.schoolIdCode} · ${s.district ?? NO_DISTRICT_LABEL}`,
    })),
  ];

  const shownLevels = levels
    ? LEVELS.filter((item) => levels.includes(item.id))
    : LEVELS;
  const selectCount = 1 + (showDistrictFilter ? 1 : 0) + (flagOptions ? 1 : 0);

  function go(patch: Record<string, string | null>) {
    const changesLevel = "level" in patch;
    const changesScope = SUMMARY_SCOPE_KEYS.some((key) => key in patch);
    const base = changesLevel
      ? withoutListParams(searchParams)
      : changesScope
        ? withoutTableParams(searchParams)
        : searchParams;
    navigate(summaryHref(basePath, base, patch));
  }

  return (
    <div
      className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end"
      aria-busy={pending || undefined}
    >
      {/* One level (Full compliance lists schools only) needs no switch. */}
      {shownLevels.length > 1 ? (
        <div className="min-w-0 lg:w-auto">
          <span
            id="summary-level-label"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            Show figures
          </span>
          <div
            role="group"
            aria-labelledby="summary-level-label"
            className={cn(
              "grid gap-1 rounded-lg bg-muted/60 p-1",
              shownLevels.length === 2 ? "grid-cols-2" : "grid-cols-3",
            )}
          >
            {shownLevels.map((item) => {
              const active = item.id === level;
              return (
                <Button
                  key={item.id}
                  type="button"
                  variant="ghost"
                  aria-pressed={active}
                  onClick={() => {
                    if (!active)
                      go({
                        level:
                          item.id === DEFAULT_SUMMARY_LEVEL ? null : item.id,
                      });
                  }}
                  className={cn(
                    "h-11 px-2 text-sm sm:px-3 lg:h-9",
                    active
                      ? "bg-card text-foreground shadow-sm hover:bg-card"
                      : "text-muted-foreground",
                  )}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div
        className={cn(
          "grid min-w-0 flex-1 grid-cols-1 gap-3",
          selectCount === 3
            ? "sm:grid-cols-3"
            : selectCount === 2
              ? "sm:grid-cols-2"
              : null,
        )}
      >
        {showDistrictFilter ? (
          <div className="min-w-0">
            <Label
              htmlFor="summary-district"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              District
            </Label>
            <Select
              value={district ?? ALL}
              onValueChange={(value) =>
                go({ district: value === ALL ? null : value, schoolId: null })
              }
            >
              <SelectTrigger id="summary-district">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{allDistrictsLabel}</SelectItem>
                {districts.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        <div className="min-w-0">
          <Label
            htmlFor="summary-school"
            className="mb-1.5 block text-xs font-medium text-muted-foreground"
          >
            School
          </Label>
          <SearchableSelect
            id="summary-school"
            options={schoolOptions}
            value={schoolId ?? ALL}
            onValueChange={(value) =>
              go({ schoolId: value === ALL ? null : value })
            }
            placeholder="All schools"
            searchPlaceholder="Search schools by name or ID"
            emptyMessage="No school matches."
            leadingIcon={
              <Building2
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
            }
            triggerClassName="h-11 rounded-md bg-card lg:h-9"
            chevron="down"
          />
        </div>

        {flagOptions ? (
          <div className="min-w-0">
            <Label
              htmlFor="summary-flag"
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Flag
            </Label>
            <Select
              value={flag ?? ALL}
              onValueChange={(value) =>
                go({ flag: value === ALL ? null : value })
              }
            >
              <SelectTrigger id="summary-flag">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All flags</SelectItem>
                {flagOptions.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>
    </div>
  );
}
