"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ACTIVITY_RANGES, DEFAULT_ACTIVITY_RANGE, type ActivityRange } from "@/lib/admin/school-activity-shape";
import { cn } from "@/lib/utils";

/** URL param the range lives in, so the server renders that range's figures. */
export const ACTIVITY_PARAM = "activity";

/**
 * The active-schools chart's range picker (owner request 2026-11-27): last 7
 * days, last 30 days (default) or this school year. Styled like the
 * dashboard's School Year picker; the list's own params are kept.
 */
export function ActivityRangePicker({ value }: { value: ActivityRange }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const query = new URLSearchParams(params.toString());
        if (next === DEFAULT_ACTIVITY_RANGE) query.delete(ACTIVITY_PARAM);
        else query.set(ACTIVITY_PARAM, next);
        const qs = query.toString();
        startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
      }}
    >
      <SelectTrigger
        aria-label="Time range"
        className={cn(
          "h-11 w-auto gap-2 rounded-full border-transparent bg-card px-3 text-xs font-medium shadow-sm lg:h-8",
          pending && "opacity-60"
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {(Object.keys(ACTIVITY_RANGES) as ActivityRange[]).map((key) => (
          <SelectItem key={key} value={key}>
            {ACTIVITY_RANGES[key]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
