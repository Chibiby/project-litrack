"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  rememberSchoolHeadDashboardLayout,
  type SchoolHeadDashboardLayout,
} from "@/lib/dashboard/school-head-layout";

const OPTIONS: { value: SchoolHeadDashboardLayout; label: string }[] = [
  { value: "classic", label: "Classic" },
  { value: "new", label: "New" },
];

/**
 * Switches the School Head dashboard between the classic layout and the new
 * one (owner 2026-12-01). The choice lives in a cookie so the server draws the
 * chosen layout on the next load with no flash; this browser only.
 */
export function SchoolHeadLayoutToggle({ value }: { value: SchoolHeadDashboardLayout }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  // Shown at once; the server catches up on refresh.
  const [selected, setSelected] = useState(value);

  function choose(next: SchoolHeadDashboardLayout) {
    if (next === selected) return;
    setSelected(next);
    rememberSchoolHeadDashboardLayout(next);
    startTransition(() => router.refresh());
  }

  return (
    <div className="flex justify-end">
      <div
        role="group"
        aria-label="Dashboard layout"
        aria-busy={pending || undefined}
        className="inline-flex rounded-full border bg-card p-0.5 shadow-sm"
      >
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={selected === o.value}
            onClick={() => choose(o.value)}
            disabled={pending}
            className={cn(
              "min-h-9 rounded-full px-4 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              "disabled:cursor-wait",
              selected === o.value
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
