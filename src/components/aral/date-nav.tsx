"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addDays, formatLocalDateKey, parseLocalDateKey } from "@/lib/date-keys";
import { addMonths } from "@/lib/month-range";
import { cn, getMonday } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
  value: string;
  onNavigate: (nextValue: string) => void;
  label: string;
  prevLabel: string;
  nextLabel: string;
  /** When true (weekly nav), step ±7 days and snap picker value to Monday. */
  snapToMonday?: boolean;
  /**
   * When true (monthly nav), step whole months and snap to the 1st. The picker
   * becomes an `<input type="month">`, since a day picker asks the teacher to
   * choose a date when the only thing that varies is the month.
   */
  snapToMonth?: boolean;
  pending?: boolean;
  /** Optional control rendered after the next button (e.g. Filter). */
  filter?: ReactNode;
  /** Right-aligned actions (e.g. Save). */
  actions?: ReactNode;
  /** Show `prevLabel` / `nextLabel` as button text instead of icon-only. */
  navLabels?: boolean;
  /**
   * Human range for the current period (e.g. `August 11 – 17, 2026`). Supplying
   * it puts the picker between the prev/next buttons and leads with the range,
   * since the range is what the teacher reads and the input is the way in.
   */
  rangeLabel?: string;
  /**
   * Periods to choose from. Supplying them replaces the date input with a
   * dropdown of named periods — the weekly sheet's way in, because a day picker
   * asks the teacher to pick a date when the only thing that varies is which
   * week, and the answer they hold in their head is "the week of the 7th".
   *
   * `value` must be one of these: a `<Select>` whose value matches no item
   * renders an empty trigger.
   */
  options?: DateNavOption[];
};

export type DateNavOption = {
  value: string;
  label: string;
  /** What the closed dropdown shows where the toolbar is narrow, e.g. `12/07-12/13`. */
  shortLabel?: string;
};

/**
 * Where the toolbar is narrow (a phone, or a tablet beside the side menu), a
 * button or dropdown becomes an icon-only 44px square. The text stays in the
 * page at zero size, so it is still the control's accessible name; give the
 * control a `title` too. Measured on the toolbar itself, not the screen.
 */
export const TOOLBAR_ICON_ONLY =
  "size-11 shrink-0 justify-center gap-0 p-0 !text-[0px] @[1180px]/nav:h-9 @[1180px]/nav:w-auto @[1180px]/nav:gap-1.5 @[1180px]/nav:px-3 @[1180px]/nav:!text-sm";

export function AralDateNav({
  value,
  onNavigate,
  label,
  prevLabel,
  nextLabel,
  snapToMonday,
  snapToMonth,
  pending,
  filter,
  actions,
  navLabels,
  rangeLabel,
  options,
}: Props) {
  const current = parseLocalDateKey(value);
  const step = snapToMonday ? 7 : 1;
  const prevValue = snapToMonth
    ? formatLocalDateKey(addMonths(current, -1))
    : formatLocalDateKey(addDays(current, -step));
  const nextValue = snapToMonth
    ? formatLocalDateKey(addMonths(current, 1))
    : formatLocalDateKey(addDays(current, step));

  function handleChange(raw: string) {
    if (!raw) return;
    if (snapToMonth) {
      // `<input type="month">` reports `YYYY-MM`; the app's period key is a full
      // local date, so anchor it on the 1st.
      onNavigate(`${raw}-01`);
      return;
    }
    const next = snapToMonday
      ? formatLocalDateKey(getMonday(parseLocalDateKey(raw)))
      : raw;
    onNavigate(next);
  }

  const pickerInput = snapToMonth ? (
    <Input
      type="month"
      value={value.slice(0, 7)}
      aria-label={label}
      className={
        rangeLabel != null
          ? "h-6 w-auto border-0 bg-transparent p-0 text-xs text-muted-foreground shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          : "w-auto"
      }
      onChange={(e) => handleChange(e.target.value)}
    />
  ) : (
    <Input
      type="date"
      value={value}
      aria-label={label}
      className={
        rangeLabel != null
          ? "h-6 w-auto border-0 bg-transparent p-0 text-xs text-muted-foreground shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          : "w-auto"
      }
      onChange={(e) => handleChange(e.target.value)}
    />
  );

  const shortLabel = options?.find((o) => o.value === value)?.shortLabel;
  const periodSelect = options != null && (
    <Select value={value} onValueChange={onNavigate}>
      <SelectTrigger
        aria-label={label}
        className={cn(
          // Narrow toolbar: it fills the space between the two arrows. Wide: it
          // holds a width the longest label fits, so the box does not resize as
          // the teacher moves between periods.
          "h-11 min-w-0 flex-1 gap-2 bg-background text-sm font-medium @[560px]/nav:w-44 @[560px]/nav:flex-none @[1180px]/nav:h-9 @[1180px]/nav:w-auto",
          snapToMonth ? "@[1180px]/nav:min-w-52" : "@[1180px]/nav:min-w-[21rem]"
        )}
      >
        {shortLabel ? (
          <div className="min-w-0 flex-1">
            <span className="block text-center tabular-nums @[1180px]/nav:hidden">{shortLabel}</span>
            <span className="hidden @[1180px]/nav:block">
              <SelectValue />
            </span>
          </div>
        ) : (
          <SelectValue />
        )}
      </SelectTrigger>
      <SelectContent className="max-h-[22rem]">
        <SelectGroup>
          <SelectLabel>{label}</SelectLabel>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );

  const picker =
    periodSelect ||
    (rangeLabel != null ? (
      <label className="flex items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5">
        <span className="text-sm font-medium text-foreground">{rangeLabel}</span>
        {pickerInput}
      </label>
    ) : (
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        {label}
        {pickerInput}
      </label>
    ));

  // Arrow only, either side of the period, at every width: a 44px target on a
  // narrow toolbar. `navLabels` asks for the text as well.
  const stepButtonClass = "h-11 min-w-11 shrink-0 px-0 @[1180px]/nav:h-9 @[1180px]/nav:min-w-9 @[1180px]/nav:px-3";

  /** Whether the period sits between the step buttons (every current caller). */
  const leadsWithPrev = rangeLabel != null || options != null;

  const prevButton = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-label={prevLabel}
      title={prevLabel}
      className={stepButtonClass}
      onClick={() => onNavigate(prevValue)}
    >
      <ChevronLeft className="h-4 w-4" />
      {navLabels ? prevLabel : null}
    </Button>
  );

  const nextButton = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      aria-label={nextLabel}
      title={nextLabel}
      className={stepButtonClass}
      onClick={() => onNavigate(nextValue)}
    >
      {navLabels ? nextLabel : null}
      <ChevronRight className="h-4 w-4" />
    </Button>
  );

  return (
    <div className="@container/nav border-b border-border/60">
      {/*
        Narrow: the period on one row, the filters and actions on the next, all
        on one row from 560px. Wide (1180px): the full labelled row. Both are
        measured on this card, so a tablet beside the side menu counts as narrow.
      */}
      <div
        className="flex flex-wrap items-center gap-2 p-4 @[1180px]/nav:gap-3"
        aria-busy={pending || undefined}
      >
        <div className="flex w-full min-w-0 items-center gap-2 @[560px]/nav:w-auto">
          {leadsWithPrev ? prevButton : null}
          {picker}
          {leadsWithPrev ? null : prevButton}
          {nextButton}
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2 @[1180px]/nav:flex-wrap @[1180px]/nav:gap-3">
          {filter}
          {actions != null && (
            <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>
          )}
        </div>
      </div>
    </div>
  );
}
